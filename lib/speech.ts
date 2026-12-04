// lib/speech.ts

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

/**
 * Membacakan teks Bahasa Indonesia menggunakan Web Speech API (lang id-ID).
 */
export function speakText(
  text: string,
  options?: { queue?: boolean }
): boolean {
  if (!text || !text.trim() || !isSpeechSupported()) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    if (!options?.queue) {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = "id-ID";
    utterance.rate = 0.98;
    utterance.pitch = 1;

    const voices = synth.getVoices();
    const idVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith("id")
    );
    if (idVoice) {
      utterance.voice = idVoice;
    }

    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speech synthesis errors
  }
}

/**
 * Mengekstrak teks bersih yang terbaca manusia dari sebuah elemen DOM,
 * mengabaikan elemen ikon/dekoratif (aria-hidden="true") agar nama ikon Material tidak terbaca.
 */
export function extractCleanVoiceText(el: Element | null): string {
  if (!el) return "";
  const explicitLabel =
    el.getAttribute("data-voice-label") || el.getAttribute("aria-label");
  if (explicitLabel && explicitLabel.trim()) {
    return explicitLabel.trim();
  }

  const parts: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
      if (txt) parts.push(txt);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const elem = node as Element;
    if (elem.getAttribute("aria-hidden") === "true") return;
    const tag = elem.tagName.toLowerCase();
    if (tag === "script" || tag === "style" || tag === "svg") return;
    for (let i = 0; i < elem.childNodes.length; i++) {
      walk(elem.childNodes[i]);
    }
  };

  walk(el);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}
