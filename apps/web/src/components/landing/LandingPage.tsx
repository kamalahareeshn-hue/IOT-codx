'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Cable,
  Code2,
  Cpu,
  FolderKanban,
  Layers,
  Menu,
  ShieldCheck,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { IotCodxLogo } from '@/components/brand/IotCodxLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const FEATURES = [
  {
    icon: Code2,
    title: 'Dual-Language Firmware IDE',
    description:
      'Author Arduino C++ and MicroPython in a dark Monaco workspace with compiler diagnostics mapped directly to source lines.',
    badge: 'Arduino C++ / Python',
  },
  {
    icon: Cable,
    title: 'Virtual Breadboard & Pin Wiring',
    description:
      'Drag electronic components onto realistic 400-point breadboards and route color-coded wires across MCU headers.',
    badge: 'React Flow + @wokwi',
  },
  {
    icon: Cpu,
    title: 'Instruction-Accurate Simulation',
    description:
      'Built on an extensible Web Worker engine architecture starting with avr8js for genuine GPIO, PWM, ADC, and USART behavior.',
    badge: 'Zero Mock Execution',
  },
  {
    icon: Bot,
    title: 'AI Hardware & Code Co-Pilot',
    description:
      'Generate schematics from natural language prompts, detect wiring faults, and inspect synchronized code and netlist patches.',
    badge: 'Registry Grounded',
  },
  {
    icon: ShieldCheck,
    title: 'Live Electrical Rule Check',
    description:
      'Deterministic Union-Find netlist analysis flags power shorts, reversed LED polarity, and missing current-limiting resistors.',
    badge: 'Netlist ERC',
  },
  {
    icon: FolderKanban,
    title: 'Structured Project Workspace',
    description:
      'Organize microcontroller labs, launch curated starter templates, and manage hardware revisions from one command deck.',
    badge: 'Developer First',
  },
];

const SUPPORTED_TARGETS = [
  { name: 'Arduino Uno R3', spec: 'ATmega328P • 16 MHz • 14 GPIO / 6 PWM' },
  { name: 'Arduino Nano', spec: 'ATmega328P • Compact Header • 8 Analog' },
  { name: 'Arduino Mega 2560', spec: 'ATmega2560 • 54 Digital I/O • 4 UART' },
  { name: 'Raspberry Pi Pico', spec: 'RP2040 • Dual Cortex-M0+ • MicroPython' },
  { name: 'ESP32 DevKit', spec: 'Xtensa Dual-Core • Wi-Fi / BLE Target' },
];

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-void)] text-[var(--text-primary)]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-void)]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="focus:outline-none">
            <IotCodxLogo />
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-[var(--text-secondary)] md:flex">
            <a href="#features" className="transition-colors hover:text-cyan-300">
              Features
            </a>
            <a href="#workbench" className="transition-colors hover:text-cyan-300">
              Workbench
            </a>
            <a href="#targets" className="transition-colors hover:text-cyan-300">
              Boards
            </a>
            <Link href="/dashboard/templates" className="transition-colors hover:text-cyan-300">
              Templates
            </Link>
            <Link href="/dashboard" className="transition-colors hover:text-cyan-300">
              Dashboard
            </Link>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Button asChild variant="ghost" size="sm">
              <Link href="/auth/login">Sign In</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/projects">Explore Projects</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/dashboard">
                Get Started
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[var(--text-secondary)] hover:text-cyan-300"
              >
                Features
              </a>
              <a
                href="#workbench"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[var(--text-secondary)] hover:text-cyan-300"
              >
                Workbench
              </a>
              <Link
                href="/dashboard/templates"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[var(--text-secondary)] hover:text-cyan-300"
              >
                Templates
              </Link>
              <Link
                href="/dashboard/projects"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[var(--text-secondary)] hover:text-cyan-300"
              >
                Explore Projects
              </Link>
              <Button asChild className="w-full">
                <Link href="/dashboard">Get Started</Link>
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="hero-mesh-bg relative overflow-hidden border-b border-[var(--border-subtle)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 font-mono-code text-xs text-cyan-300">
              <Zap className="h-3.5 w-3.5 animate-subtle-pulse" />
              AI-POWERED ELECTRONICS &amp; EMBEDDED IDE
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-6xl">
              Build, Connect,{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-cyan-400 to-blue-500 bg-clip-text text-transparent">
                Simulate.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              <strong className="font-semibold text-[var(--text-primary)]">IOT Codx</strong> is a
              next-generation browser workbench for writing Arduino C++ and MicroPython firmware,
              wiring virtual breadboard circuits, inspecting serial telemetry, and accelerating
              hardware design with an AI Co-Pilot.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/dashboard">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                <Link href="/dashboard/projects">Explore Projects</Link>
              </Button>
            </div>
          </div>

          {/* Futuristic IDE Preview Frame */}
          <div
            id="workbench"
            className="mx-auto mt-14 max-w-5xl rounded-2xl border border-cyan-500/25 bg-[var(--bg-surface)]/95 p-2 shadow-[0_30px_90px_rgba(0,229,255,0.1)]"
          >
            <div className="flex items-center justify-between rounded-t-xl border-b border-[var(--border-subtle)] bg-[var(--bg-void)] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                <span className="ml-2 font-mono-code text-xs text-[var(--text-secondary)]">
                  IOT Codx Workbench // Smart_Traffic_Controller
                </span>
              </div>
              <Badge variant="default">Arduino Uno • ATmega328P</Badge>
            </div>

            <div className="grid grid-cols-1 gap-2 p-2 md:grid-cols-12">
              {/* Code Pane Mock */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4 md:col-span-6">
                <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span className="font-mono-code text-cyan-300">sketch.ino</span>
                  <span className="font-mono-code">C++17 • AVR</span>
                </div>
                <pre className="overflow-x-auto font-mono-code text-xs leading-6 text-slate-300">
                  <code>
{`const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("SIGNAL: ACTIVE");
  delay(500);
}`}
                  </code>
                </pre>
              </div>

              {/* Circuit & Serial Preview */}
              <div className="flex flex-col gap-2 md:col-span-6">
                <div className="ide-grid-bg flex flex-1 flex-col justify-between rounded-lg border border-[var(--border-subtle)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-code text-xs text-blue-300">
                      CIRCUIT CANVAS // BREADBOARD
                    </span>
                    <Badge variant="success">ERC CLEAN</Badge>
                  </div>
                  <div className="my-5 flex items-center justify-around gap-2">
                    <div className="rounded-lg border border-cyan-500/40 bg-[var(--bg-surface)] px-3 py-2 text-center">
                      <Cpu className="mx-auto h-6 w-6 text-cyan-300" />
                      <span className="mt-1 block font-mono-code text-[10px] text-[var(--text-secondary)]">
                        UNO R3
                      </span>
                    </div>
                    <div className="h-0.5 flex-1 bg-gradient-to-r from-cyan-400 to-blue-500" />
                    <div className="rounded-lg border border-blue-500/40 bg-[var(--bg-surface)] px-3 py-2 text-center">
                      <Layers className="mx-auto h-6 w-6 text-blue-300" />
                      <span className="mt-1 block font-mono-code text-[10px] text-[var(--text-secondary)]">
                        220Ω + LED
                      </span>
                    </div>
                  </div>
                  <div className="font-mono-code text-[11px] text-[var(--text-muted)]">
                    D13 ──▶ a12 [Breadboard] e12 ──▶ R1(220Ω) ──▶ LED1(A)
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono-code text-[11px] text-[var(--text-secondary)]">
                    <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                    SERIAL MONITOR (9600 BAUD)
                  </div>
                  <div className="font-mono-code text-xs text-emerald-400">
                    [00:00.500] SIGNAL: ACTIVE
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Sections */}
      <section id="features" className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-12 max-w-2xl">
          <p className="font-mono-code text-xs uppercase tracking-widest text-cyan-400">
            Platform Capabilities
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
            Engineered for Real Embedded Workflows
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Every layer of IOT Codx is architected to separate interactive circuit design,
            deterministic firmware execution, and validated AI assistance.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card
                key={feature.title}
                className="group border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:-translate-y-0.5 hover:border-cyan-500/50 hover:shadow-[0_12px_36px_rgba(0,229,255,0.08)]"
              >
                <CardHeader>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/25 bg-cyan-500/10 text-cyan-300 transition-colors group-hover:bg-cyan-500/20">
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="neutral">{feature.badge}</Badge>
                  </div>
                  <CardTitle className="text-base text-white">{feature.title}</CardTitle>
                  <CardDescription className="pt-1.5 text-sm leading-relaxed">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Supported Boards Strip */}
      <section
        id="targets"
        className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-code text-xs uppercase tracking-widest text-blue-400">
                Target Hardware Matrix
              </p>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-white">
                Multi-Board &amp; Multi-Engine Ready
              </h2>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/components">View Component Catalog</Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SUPPORTED_TARGETS.map((board) => (
              <div
                key={board.name}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-void)] p-4 transition-colors hover:border-blue-500/40"
              >
                <div className="text-sm font-semibold text-white">{board.name}</div>
                <div className="mt-1.5 font-mono-code text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {board.spec}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="glass-panel flex flex-col items-start justify-between gap-6 rounded-2xl border border-cyan-500/30 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-white">
              Ready to prototype your next IoT system?
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Launch the IOT Codx dashboard to browse starter circuits, manage projects, and inspect
              hardware components.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/dashboard">Open Dashboard</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/70">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="space-y-1.5">
            <IotCodxLogo />
            <p className="text-xs text-[var(--text-muted)]">
              IOT Codx — Futuristic Embedded Electronics &amp; Microcontroller Simulation Platform.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[var(--text-secondary)]">
            <Link href="/dashboard" className="hover:text-cyan-300">
              Dashboard
            </Link>
            <Link href="/dashboard/projects" className="hover:text-cyan-300">
              My Projects
            </Link>
            <Link href="/dashboard/templates" className="hover:text-cyan-300">
              Templates
            </Link>
            <Link href="/dashboard/ai-assistant" className="hover:text-cyan-300">
              AI Assistant
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
