'use client';

import React, { useRef } from 'react';
import Editor, { loader, type BeforeMount, type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { detectMonacoLanguage } from '@/features/code-editor/lib/code-formatter';
import type { FirmwareLanguage } from '@/types/ide';

if (typeof window !== 'undefined') {
  loader.config({ paths: { vs: '/monaco/vs' } });
}

let completionsRegistered = false;

interface MonacoEditorPaneProps {
  filePath: string;
  content: string;
  projectLanguage: FirmwareLanguage;
  fontSize: number;
  tabSize: 2 | 4;
  onChange: (value: string) => void;
  onSaveShortcut?: () => void;
  onFormatShortcut?: () => void;
}

export function MonacoEditorPane({
  filePath,
  content,
  projectLanguage,
  fontSize,
  tabSize,
  onChange,
  onSaveShortcut,
  onFormatShortcut,
}: MonacoEditorPaneProps) {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoLanguage = detectMonacoLanguage(filePath, projectLanguage);

  const handleBeforeMount: BeforeMount = (monaco) => {
    monaco.editor.defineTheme('iot-codx-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
        { token: 'keyword', foreground: '00e5ff', fontStyle: 'bold' },
        { token: 'type', foreground: '60a5fa' },
        { token: 'number', foreground: 'a78bfa' },
        { token: 'string', foreground: '34d399' },
        { token: 'delimiter', foreground: '94a3b8' },
      ],
      colors: {
        'editor.background': '#05070d',
        'editor.foreground': '#e2e8f0',
        'editorLineNumber.foreground': '#475569',
        'editorLineNumber.activeForeground': '#00e5ff',
        'editor.lineHighlightBackground': '#0b1222',
        'editorCursor.foreground': '#00e5ff',
        'editor.selectionBackground': '#06b6d433',
        'editorGutter.background': '#070a12',
        'editorIndentGuide.background1': '#1e293b',
        'editorIndentGuide.activeBackground1': '#334155',
      },
    });

    if (!completionsRegistered) {
      completionsRegistered = true;

      monaco.languages.registerCompletionItemProvider('cpp', {
        provideCompletionItems: (
          model: Monaco.editor.ITextModel,
          position: Monaco.Position
        ) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };

          const arduinoSymbols = [
            ['pinMode', 'pinMode(${1:pin}, ${2:OUTPUT});', 'Configure pin mode'],
            ['digitalWrite', 'digitalWrite(${1:pin}, ${2:HIGH});', 'Write HIGH/LOW to digital pin'],
            ['digitalRead', 'digitalRead(${1:pin})', 'Read digital pin state'],
            ['analogRead', 'analogRead(${1:A0})', 'Read 10-bit ADC channel'],
            ['analogWrite', 'analogWrite(${1:pin}, ${2:128});', 'Write PWM duty cycle (0-255)'],
            ['Serial.begin', 'Serial.begin(${1:9600});', 'Initialize USART baud rate'],
            ['Serial.println', 'Serial.println(${1:value});', 'Print line to Serial Monitor'],
            ['delay', 'delay(${1:500});', 'Delay in milliseconds'],
            ['INPUT_PULLUP', 'INPUT_PULLUP', 'Enable internal pull-up resistor'],
          ] as const;

          return {
            suggestions: arduinoSymbols.map(([label, insertText, detail]) => ({
              label,
              kind: monaco.languages.CompletionItemKind.Function,
              insertText,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              detail: `Arduino: ${detail}`,
              range,
            })),
          };
        },
      });

      monaco.languages.registerCompletionItemProvider('python', {
        provideCompletionItems: (
          model: Monaco.editor.ITextModel,
          position: Monaco.Position
        ) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };

          const micropythonSymbols = [
            ['Pin', 'Pin(${1:25}, Pin.OUT)', 'machine.Pin GPIO descriptor'],
            ['PWM', 'PWM(Pin(${1:15}))', 'machine.PWM hardware timer output'],
            ['ADC', 'ADC(Pin(${1:26}))', 'machine.ADC analog input'],
            ['time.sleep', 'time.sleep(${1:0.5})', 'Sleep seconds'],
            ['time.sleep_ms', 'time.sleep_ms(${1:100})', 'Sleep milliseconds'],
          ] as const;

          return {
            suggestions: micropythonSymbols.map(([label, insertText, detail]) => ({
              label,
              kind: monaco.languages.CompletionItemKind.Function,
              insertText,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              detail: `MicroPython: ${detail}`,
              range,
            })),
          };
        },
      });
    }
  };

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      onSaveShortcut?.();
    });

    editor.addCommand(
      monaco.KeyMod.Shift | monaco.KeyMod.Alt | monaco.KeyCode.KeyF,
      () => {
        onFormatShortcut?.();
      }
    );
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070d]">
      <Editor
        path={filePath}
        language={monacoLanguage}
        theme="iot-codx-dark"
        value={content}
        onChange={(value) => onChange(value ?? '')}
        beforeMount={handleBeforeMount}
        onMount={handleMount}
        loading={
          <div className="flex h-full items-center justify-center font-mono-code text-xs text-[var(--text-secondary)]">
            Initializing Monaco Editor...
          </div>
        }
        options={{
          fontSize,
          tabSize,
          insertSpaces: true,
          fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
          fontLigatures: true,
          lineNumbers: 'on',
          glyphMargin: true,
          folding: true,
          minimap: { enabled: true },
          bracketPairColorization: { enabled: true },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          renderLineHighlight: 'all',
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          padding: { top: 12, bottom: 12 },
        }}
      />
    </div>
  );
}
