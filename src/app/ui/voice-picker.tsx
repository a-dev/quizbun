import { useId } from "react";

import { useVoicePreference } from "@/shared/lib/speech";
import { Select } from "@/shared/ui/select";

import styles from "./voice-picker.module.css";

// Sentinel for "no voice" — Base UI's Select needs a concrete value, and an
// empty string clashes with its placeholder handling, so use a named token.
const OFF = "off";

function englishVoices(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const english = voices.filter((voice) => voice.lang.toLowerCase().split("-")[0] === "en");
  const local = english.filter((voice) => voice.localService);
  const list = local.length > 0 ? local : english;
  return [...list].sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
}

export function VoicePicker() {
  const { voices, selectedVoiceUri, selectVoice } = useVoicePreference();
  const labelId = useId();

  const options = englishVoices(voices);

  if (options.length === 0) return null;

  const items = [
    { value: OFF, label: "Off" },
    ...options.map((voice) => ({ value: voice.voiceURI, label: `${voice.name} (${voice.lang})` })),
  ];

  return (
    <fieldset className={styles.root} aria-labelledby={labelId}>
      <span id={labelId} className={styles.label}>
        Read aloud
      </span>
      <Select
        size="s"
        items={items}
        value={selectedVoiceUri ?? OFF}
        onValueChange={(value) => selectVoice(value === OFF ? null : value)}
        scrollArrows
        triggerProps={{ "aria-labelledby": labelId }}
      >
        {items.map((item) => (
          <Select.Item key={item.value} value={item.value}>
            {item.label}
          </Select.Item>
        ))}
      </Select>
    </fieldset>
  );
}
