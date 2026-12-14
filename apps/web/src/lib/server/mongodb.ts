import { MongoClient, ObjectId, type Collection, type Db } from 'mongodb';
import { ApiHttpError } from '@/lib/server/http';

declare global {
  var __iotCodxMongoPromise: Promise<MongoClient> | undefined;
  var __iotCodxMongoSchemaReady: boolean | undefined;
}

export function getMongoConfig(): { url: string; dbName: string } {
  const url = (process.env.MONGODB_URL ?? 'mongodb://localhost:27017').trim();
  const dbName = (process.env.MONGODB_DATABASE ?? 'iot_codx').trim() || 'iot_codx';
  return { url, dbName };
}

export function isMongoConfigured(): boolean {
  const { url, dbName } = getMongoConfig();
  return Boolean(url && dbName);
}

export function parseObjectId(value: string, label = 'id'): ObjectId {
  const cleaned = value.trim();
  if (!ObjectId.isValid(cleaned) || new ObjectId(cleaned).toHexString() !== cleaned.toLowerCase()) {
    throw new ApiHttpError(422, `Invalid MongoDB ObjectId for ${label}.`);
  }
  return new ObjectId(cleaned);
}

const COLLECTION_VALIDATORS: Record<string, Record<string, unknown>> = {
  users: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['name', 'email', 'password_hash', 'created_at'],
      properties: {
        name: { bsonType: 'string', minLength: 1 },
        email: { bsonType: 'string', minLength: 3 },
        password_hash: { bsonType: 'string', minLength: 20 },
        username: { bsonType: 'string' },
        bio: { bsonType: 'string' },
        preferred_board: { bsonType: 'string' },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' },
      },
    },
  },
  projects: {
    $jsonSchema: {
      bsonType: 'object',
      required: [
        'user_id',
        'project_name',
        'board_type',
        'diagram',
        'source_code',
        'created_at',
        'updated_at',
      ],
      properties: {
        user_id: { bsonType: 'objectId' },
        project_name: { bsonType: 'string', minLength: 1 },
        description: { bsonType: 'string' },
        board_type: { bsonType: 'string', minLength: 1 },
        language: { bsonType: 'string' },
        diagram: { bsonType: 'object' },
        source_code: { bsonType: 'string' },
        files: { bsonType: 'array' },
        settings: { bsonType: 'object' },
        is_public: { bsonType: 'bool' },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' },
      },
    },
  },
  project_versions: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['project_id', 'version_number', 'diagram', 'source_code', 'created_at'],
      properties: {
        project_id: { bsonType: 'objectId' },
        user_id: { bsonType: 'objectId' },
        version_number: { bsonType: 'int', minimum: 1 },
        commit_message: { bsonType: 'string' },
        board_type: { bsonType: 'string' },
        language: { bsonType: 'string' },
        diagram: { bsonType: 'object' },
        source_code: { bsonType: 'string' },
        files_snapshot: { bsonType: 'array' },
        settings: { bsonType: 'object' },
        created_at: { bsonType: 'date' },
      },
    },
  },
  component_templates: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['component_name', 'component_type', 'pin_definitions', 'properties'],
      properties: {
        slug: { bsonType: 'string' },
        component_name: { bsonType: 'string', minLength: 1 },
        component_type: { bsonType: 'string', minLength: 1 },
        pin_definitions: { bsonType: 'array' },
        properties: { bsonType: 'object' },
        category: { bsonType: 'string' },
        board_type: { bsonType: 'string' },
        difficulty: { bsonType: 'string' },
        description: { bsonType: 'string' },
        is_official: { bsonType: 'bool' },
        created_at: { bsonType: 'date' },
      },
    },
  },
  simulation_sessions: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['project_id', 'board_type', 'status', 'created_at'],
      properties: {
        project_id: { bsonType: 'objectId' },
        user_id: { bsonType: 'objectId' },
        board_type: { bsonType: 'string', minLength: 1 },
        status: { enum: ['created', 'running', 'stopped', 'completed', 'error'] },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' },
      },
    },
  },
  chat_conversations: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['user_id', 'title', 'messages', 'created_at', 'updated_at'],
      properties: {
        user_id: { bsonType: 'objectId' },
        project_id: { bsonType: 'string' },
        title: { bsonType: 'string', minLength: 1 },
        messages: { bsonType: 'array' },
        created_at: { bsonType: 'date' },
        updated_at: { bsonType: 'date' },
      },
    },
  },
};

const DEFAULT_COMPONENT_TEMPLATES = [
  {
    slug: 'arduino-uno-r3',
    component_name: 'Arduino Uno R3',
    component_type: 'arduino-uno',
    category: 'Boards',
    board_type: 'Arduino Uno',
    difficulty: 'Beginner',
    description: 'ATmega328P 8-bit AVR development board supported by avr8js simulation.',
    pin_definitions: [
      { id: '5V', label: '5V', kind: 'power', voltage: 5 },
      { id: '3.3V', label: '3.3V', kind: 'power', voltage: 3.3 },
      { id: 'GND.1', label: 'GND', kind: 'ground', voltage: 0 },
      { id: 'D13', label: 'D13', kind: 'digital' },
      { id: 'A4', label: 'A4 (SDA)', kind: 'i2c' },
      { id: 'A5', label: 'A5 (SCL)', kind: 'i2c' },
    ],
    properties: { mcu: 'ATmega328P', clockMHz: 16, operatingVoltage: 5 },
    is_official: true,
  },
  {
    slug: 'led-cyan',
    component_name: 'LED (Cyan)',
    component_type: 'led-cyan',
    category: 'LEDs',
    board_type: 'Arduino Uno',
    difficulty: 'Beginner',
    description: 'Standard 5mm cyan status LED requiring a current-limiting resistor in series.',
    pin_definitions: [
      { id: 'A', label: 'Anode (+)', kind: 'passive' },
      { id: 'C', label: 'Cathode (-)', kind: 'passive' },
    ],
    properties: { color: '#00e5ff', forwardVoltage: 2.1 },
    is_official: true,
  },
  {
    slug: 'resistor-220',
    component_name: 'Resistor 220 Ohm',
    component_type: 'resistor-220',
    category: 'Resistors',
    board_type: 'Arduino Uno',
    difficulty: 'Beginner',
    description: 'Current-limiting axial resistor for GPIO-driven LEDs.',
    pin_definitions: [
      { id: '1', label: 'Lead 1', kind: 'passive' },
      { id: '2', label: 'Lead 2', kind: 'passive' },
    ],
    properties: { resistanceOhms: 220 },
    is_official: true,
  },
  {
    slug: 'ssd1306-oled',
    component_name: 'SSD1306 OLED (128x64)',
    component_type: 'ssd1306',
    category: 'Displays',
    board_type: 'Arduino Uno',
    difficulty: 'Intermediate',
    description: 'I2C monochrome OLED display module at default address 0x3C.',
    pin_definitions: [
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0 },
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 3.3 },
      { id: 'SCL', label: 'SCL', kind: 'i2c' },
      { id: 'SDA', label: 'SDA', kind: 'i2c' },
    ],
    properties: { i2cAddress: '0x3C', resolution: '128x64' },
    is_official: true,
  },
  {
    slug: 'dht22-sensor',
    component_name: 'DHT22 Temperature & Humidity',
    component_type: 'dht22',
    category: 'Sensors',
    board_type: 'Arduino Uno',
    difficulty: 'Intermediate',
    description: 'Single-wire digital temperature and humidity sensor.',
    pin_definitions: [
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5 },
      { id: 'SDA', label: 'DATA', kind: 'digital' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0 },
    ],
    properties: { protocol: 'single-wire', defaultTempC: 24.5, defaultHumidity: 52.0 },
    is_official: true,
  },
  {
    slug: 'hc-sr04-ultrasonic',
    component_name: 'HC-SR04 Ultrasonic Sensor',
    component_type: 'hc-sr04',
    category: 'Sensors',
    board_type: 'Arduino Uno',
    difficulty: 'Intermediate',
    description: 'Ultrasonic distance sensor using TRIG input and ECHO pulse width output.',
    pin_definitions: [
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5 },
      { id: 'TRIG', label: 'TRIG', kind: 'digital' },
      { id: 'ECHO', label: 'ECHO', kind: 'digital' },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0 },
    ],
    properties: { operatingVoltage: 5, defaultDistanceCm: 42 },
    is_official: true,
  },
  {
    slug: 'servo-sg90',
    component_name: 'Micro Servo (SG90)',
    component_type: 'servo',
    category: 'Input Devices',
    board_type: 'Arduino Uno',
    difficulty: 'Beginner',
    description: '50Hz PWM positional micro servo motor (0-180 degrees).',
    pin_definitions: [
      { id: 'PWM', label: 'PWM', kind: 'pwm' },
      { id: 'VCC', label: 'VCC', kind: 'power', voltage: 5 },
      { id: 'GND', label: 'GND', kind: 'ground', voltage: 0 },
    ],
    properties: { minAngle: 0, maxAngle: 180 },
    is_official: true,
  },
];

async function ensureCollectionsAndIndexes(db: Db): Promise<void> {
  const existingNames = new Set(
    (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name)
  );

  // Create missing collections in parallel; avoid redundant collMod calls on every cold process start
  await Promise.all(
    Object.entries(COLLECTION_VALIDATORS)
      .filter(([name]) => !existingNames.has(name))
      .map(([name, validator]) =>
        db.createCollection(name, {
          validator,
          validationLevel: 'moderate',
          validationAction: 'error',
        })
      )
  );

  const templates: Collection = db.collection('component_templates');
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true, name: 'idx_users_email_unique' }),
    db.collection('users').createIndex({ created_at: -1 }, { name: 'idx_users_created_at' }),
    db
      .collection('projects')
      .createIndex({ user_id: 1, updated_at: -1 }, { name: 'idx_projects_user_updated' }),
    db.collection('projects').createIndex({ board_type: 1 }, { name: 'idx_projects_board_type' }),
    db
      .collection('project_versions')
      .createIndex(
        { project_id: 1, version_number: -1 },
        { unique: true, name: 'idx_project_versions_project_ver_unique' }
      ),
    templates.createIndex(
      { component_type: 1 },
      { unique: true, name: 'idx_component_templates_type_unique' }
    ),
    templates.createIndex({ component_name: 1 }, { name: 'idx_component_templates_name' }),
    db
      .collection('simulation_sessions')
      .createIndex({ project_id: 1, created_at: -1 }, { name: 'idx_sim_sessions_project_created' }),
    db
      .collection('simulation_sessions')
      .createIndex({ user_id: 1, created_at: -1 }, { name: 'idx_sim_sessions_user_created' }),
    db
      .collection('chat_conversations')
      .createIndex({ user_id: 1, updated_at: -1 }, { name: 'idx_chat_conversations_user_updated' }),
    db
      .collection('chat_conversations')
      .createIndex(
        { user_id: 1, project_id: 1, updated_at: -1 },
        { name: 'idx_chat_conversations_user_project' }
      ),
  ]);

  const templateCount = await templates.estimatedDocumentCount();
  if (templateCount < DEFAULT_COMPONENT_TEMPLATES.length) {
    const now = new Date();
    await Promise.all(
      DEFAULT_COMPONENT_TEMPLATES.map((tpl) =>
        templates.updateOne(
          { component_type: tpl.component_type },
          { $setOnInsert: { ...tpl, created_at: now } },
          { upsert: true }
        )
      )
    );
  }
}

function buildMongoClient(url: string, timeoutMs: number): MongoClient {
  return new MongoClient(url, {
    serverSelectionTimeoutMS: timeoutMs,
    connectTimeoutMS: timeoutMs,
    maxPoolSize: 20,
    minPoolSize: 2,
    family: 4,
  });
}

export async function getMongoDb(): Promise<Db> {
  const { url, dbName } = getMongoConfig();
  if (!url || !dbName) {
    throw new ApiHttpError(
      503,
      'MongoDB is not configured. Set MONGODB_URL and MONGODB_DATABASE.'
    );
  }

  if (!globalThis.__iotCodxMongoPromise) {
    const isLocalHost = /^mongodb:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url);
    const timeoutMs = isLocalHost ? 600 : 4000;
    const client = buildMongoClient(url, timeoutMs);
    globalThis.__iotCodxMongoPromise = client.connect().catch((err) => {
      globalThis.__iotCodxMongoPromise = undefined;
      throw err;
    });
  }

  try {
    const client = await globalThis.__iotCodxMongoPromise;
    const db = client.db(dbName);
    if (!globalThis.__iotCodxMongoSchemaReady) {
      await db.command({ ping: 1 });
      await ensureCollectionsAndIndexes(db);
      globalThis.__iotCodxMongoSchemaReady = true;
    }
    return db;
  } catch (err) {
    if (err instanceof ApiHttpError) throw err;
    globalThis.__iotCodxMongoPromise = undefined;
    globalThis.__iotCodxMongoSchemaReady = false;
    throw new ApiHttpError(
      503,
      'MongoDB server is unreachable. Start MongoDB Community Server and verify MONGODB_URL.'
    );
  }
}

export async function isMongoConnected(): Promise<boolean> {
  const { url, dbName } = getMongoConfig();
  if (!url || !dbName) return false;
  try {
    if (globalThis.__iotCodxMongoPromise) {
      const client = await globalThis.__iotCodxMongoPromise;
      await client.db(dbName).command({ ping: 1 });
      return true;
    }
    const client = buildMongoClient(url, 400);
    globalThis.__iotCodxMongoPromise = client.connect().catch((err) => {
      globalThis.__iotCodxMongoPromise = undefined;
      throw err;
    });
    const connected = await globalThis.__iotCodxMongoPromise;
    await connected.db(dbName).command({ ping: 1 });
    return true;
  } catch {
    globalThis.__iotCodxMongoPromise = undefined;
    return false;
  }
}
