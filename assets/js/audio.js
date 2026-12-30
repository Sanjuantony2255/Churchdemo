// Procedural Web Audio engine + gentle SpeechSynthesis voice narrator for Daniel.
// Works completely offline with zero external audio files required.

(function () {
  class ChurchAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.ambientGain = null;
      this.enabled = true;
      this.voiceEnabled = true;
      this.isSpeaking = false;
      this.ambientStarted = false;
      this.chimeTimer = 0;
      this.selectedVoiceEn = null;
      this.selectedVoiceMl = null;
      this.currentLang = 'en';
      this._initVoices();
    }

    _initVoices() {
      this.voices = [];
      this.voiceGender = 'female';
      this.voiceMode = 'auto'; // auto (page language) | en | ml | both
      try {
        const saved = JSON.parse(localStorage.getItem('church-voice') || '{}');
        if (saved.gender === 'male' || saved.gender === 'female') this.voiceGender = saved.gender;
        if (['auto', 'en', 'ml', 'both'].includes(saved.mode)) this.voiceMode = saved.mode;
      } catch (e) { /* storage blocked */ }
      if (!('speechSynthesis' in window)) return;
      const load = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
        this.selectedVoiceEn = this._voiceFor('en', this.voiceGender).voice;
        this.selectedVoiceMl = this._voiceFor('ml', this.voiceGender).voice;
      };
      load();
      if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener('voiceschanged', load);
      else window.speechSynthesis.onvoiceschanged = load;
    }

    // Voice names rarely state the gender, so match well-known names on each platform.
    _genderOf(v) {
      const n = (v.name || '') + ' ' + (v.voiceURI || '');
      if (/female|woman|girl|neerja|heera|sobhana|swara|kalpana|lekha|veena|aria|jenny|zira|samantha|karen|moira|tessa|susan|hazel|libby|sonia|emma|ava|allison|kate|serena|fiona|victoria|michelle|natasha|clara|salli|joanna|kendra|ivy|raveena|aditi|kajal|ml-in-standard-a|ml-in-wavenet-a|en-in-standard-a|en-in-standard-d/i.test(n)) return 'female';
      if (/\bmale\b|\bman\b|boy|midhun|prabhat|ravi|hemant|guy|david|mark|daniel|george|ryan|alex|fred|thomas|rishi|aaron|arthur|oliver|james|brian|matthew|justin|joey|eric|christopher|roger|ml-in-standard-b|ml-in-wavenet-b|en-in-standard-b|en-in-standard-c/i.test(n)) return 'male';
      return '';
    }

    _voiceFor(lang, gender) {
      const vs = this.voices || [];
      const isLang = lang === 'ml'
        ? v => /^ml([-_]|$)/i.test(v.lang) || /malayalam/i.test(v.name)
        : v => /^en[-_]?/i.test(v.lang);
      let pool = vs.filter(isLang);
      if (lang === 'en') { // Indian English first, then British, then any English
        const rank = v => (/en[-_]IN/i.test(v.lang) ? 0 : /en[-_]GB/i.test(v.lang) ? 1 : 2) + (/natural|online|neural|google/i.test(v.name) ? -0.5 : 0);
        pool = pool.slice().sort((a, b) => rank(a) - rank(b));
      } else pool = pool.slice().sort((a, b) => (/natural|online|neural/i.test(b.name) ? 1 : 0) - (/natural|online|neural/i.test(a.name) ? 1 : 0));
      const match = pool.find(v => this._genderOf(v) === gender);
      if (match) return { voice: match, pitch: 1, exact: true };
      // No voice of that gender: use another voice of the language and shift the pitch
      return { voice: pool[0] || null, pitch: gender === 'male' ? 0.72 : 1.22, exact: false };
    }

    hasVoice(lang) { return !!this._voiceFor(lang, this.voiceGender).voice; }

    setVoicePrefs(p) {
      if (p.gender === 'male' || p.gender === 'female') this.voiceGender = p.gender;
      if (['auto', 'en', 'ml', 'both'].includes(p.mode)) this.voiceMode = p.mode;
      try { localStorage.setItem('church-voice', JSON.stringify({ gender: this.voiceGender, mode: this.voiceMode })); } catch (e) { /* storage blocked */ }
      this.stopSpeech();
    }

    setLang(lang) {
      this.currentLang = lang === 'ml' ? 'ml' : 'en';
      this.stopSpeech();
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.65 : 0;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambientStarted && this.ctx) {
        this._startAmbient();
      }
      return this.ctx;
    }

    _startAmbient() {
      if (this.ambientStarted || !this.ctx) return;
      this.ambientStarted = true;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.04;
      this.ambientGain.connect(this.master);

      // Soft warm organ-like drone (gentle C major 9th chord shimmer)
      const freqs = [130.81, 196.0, 261.63, 329.63];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 460 + idx * 80;

        const g = this.ctx.createGain();
        g.gain.value = idx === 0 ? 0.35 : 0.16;

        // Subtle slow breath modulation
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = 0.08 + idx * 0.025;
        lfoGain.gain.value = 0.04;
        lfo.connect(lfoGain);
        lfoGain.connect(g.gain);
        lfo.start();

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.ambientGain);
        osc.start();
      });

      // Soft wind breeze filtered noise
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (last + 0.02 * white) / 1.02;
        last = data[i];
        data[i] *= 2.2;
      }
      const wind = this.ctx.createBufferSource();
      wind.buffer = noiseBuf;
      wind.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 0.8;
      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.22;
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.ambientGain);
      wind.start();

      // Occasional gentle birdsong chirp
      setInterval(() => {
        if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
        if (Math.random() < 0.42) this._playBird();
      }, 4200);
    }

    _playBird() {
      const ctx = this.ctx;
      if (!ctx) return;
      const now = ctx.currentTime;
      const base = 1650 + Math.random() * 900;
      for (let i = 0; i < 2; i++) {
        const t = now + i * (0.14 + Math.random() * 0.08);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + 0.055);
        osc.frequency.exponentialRampToValueAtTime(base * 0.94, t + 0.11);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.022, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.14);
      }
    }

    setEnabled(on) {
      this.enabled = !!on;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.enabled ? 0.65 : 0, this.ctx.currentTime, 0.08);
      }
      if (!this.enabled) {
        this.stopSpeech();
      }
    }

    setVoiceEnabled(on) {
      this.voiceEnabled = !!on;
      if (!this.voiceEnabled) this.stopSpeech();
    }

    ringBell() {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      // Rich church bronze bell partials (E4 fundamental + minor third hum + overtones)
      const partials = [
        { mult: 0.5, gain: 0.22, dur: 4.8 },
        { mult: 1.0, gain: 0.42, dur: 4.2 },
        { mult: 1.2, gain: 0.26, dur: 3.1 },
        { mult: 1.5, gain: 0.18, dur: 2.5 },
        { mult: 2.0, gain: 0.15, dur: 2.1 },
        { mult: 2.75, gain: 0.08, dur: 1.4 },
        { mult: 4.1, gain: 0.05, dur: 0.9 }
      ];
      const base = 329.63; // E4
      partials.forEach(p => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * p.mult, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(p.gain * 0.45, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + p.dur);
        osc.connect(g);
        g.connect(this.master);
        osc.start(now);
        osc.stop(now + p.dur + 0.05);
      });
    }

    playStationChime() {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 soft harp-like chime
      notes.forEach((n, i) => {
        const t = now + i * 0.14;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 1.45);
      });
    }

    playFootstep(onStone = true) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(onStone ? 125 + Math.random() * 25 : 88 + Math.random() * 18, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.045);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(onStone ? 0.032 : 0.022, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    // Long utterances get cut off in Chrome after ~15 s, so speak in short sentence chunks.
    _chunks(text) {
      const out = [];
      String(text || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?।;])\s+/).forEach(sentence => {
        let s = sentence;
        while (s.length > 180) {
          let cut = s.lastIndexOf(', ', 180); if (cut < 60) cut = s.lastIndexOf(' ', 180); if (cut < 60) cut = 180;
          out.push(s.slice(0, cut + 1)); s = s.slice(cut + 1).trim();
        }
        if (s) out.push(s);
      });
      return out;
    }

    speak(text, onStateChange, langOverride) {
      this.speakParts([{ text, lang: langOverride || this.currentLang || 'en' }], onStateChange);
    }

    // textFor(lang) returns the text in that language; the voice mode decides which language(s) to read.
    speakStation(textFor, pageLang, onStateChange) {
      const langs = this.voiceMode === 'both' ? ['en', 'ml'] : [this.voiceMode === 'auto' ? (pageLang || this.currentLang) : this.voiceMode];
      this.speakParts(langs.map(l => ({ text: textFor(l), lang: l })), onStateChange);
    }

    speakParts(parts, onStateChange) {
      if (!('speechSynthesis' in window) || !this.enabled || !this.voiceEnabled) {
        if (onStateChange) onStateChange(false);
        return;
      }
      this.stopSpeech();
      const queue = [];
      parts.forEach(p => {
        if (!p.text) return;
        if (p.lang === 'ml' && !this.hasVoice('ml') && this.onNotice && !this._mlWarned) {
          this._mlWarned = true;
          this.onNotice('ml-missing');
        }
        const v = this._voiceFor(p.lang, this.voiceGender);
        this._chunks(p.text).forEach(c => queue.push({ text: c, lang: p.lang, v }));
      });
      if (!queue.length) { if (onStateChange) onStateChange(false); return; }
      const token = (this._token = (this._token || 0) + 1);
      this.isSpeaking = true;
      if (onStateChange) onStateChange(true);
      const finish = () => { if (token !== this._token) return; this.isSpeaking = false; if (onStateChange) onStateChange(false); };
      queue.forEach((q, i) => {
        try {
          const u = new SpeechSynthesisUtterance(q.text);
          if (q.v.voice) u.voice = q.v.voice;
          u.lang = q.v.voice ? q.v.voice.lang : (q.lang === 'ml' ? 'ml-IN' : 'en-IN');
          u.rate = q.lang === 'ml' ? 0.88 : 0.93;
          u.pitch = q.v.pitch;
          u.volume = 0.95;
          if (i === queue.length - 1) u.onend = finish;
          u.onerror = e => { if (e && e.error !== 'interrupted' && e.error !== 'canceled') finish(); };
          window.speechSynthesis.speak(u);
        } catch (e) { finish(); }
      });
    }

    stopSpeech() {
      if (!('speechSynthesis' in window)) return;
      try {
        this._token = (this._token || 0) + 1;
        window.speechSynthesis.cancel();
      } catch (e) {}
      this.isSpeaking = false;
    }
  }

  window.churchAudio = new ChurchAudio();
})();
