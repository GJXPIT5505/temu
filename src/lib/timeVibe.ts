import type { GameId } from '../../shared/types';

export type DayPeriod = 'pagi' | 'siang' | 'sore' | 'malam' | 'begadang';

export interface MascotQuote {
  text: string;
  ctaLabel: string;
  gameId: GameId;
}

export interface TimeVibeBundle {
  period: DayPeriod;
  badge: string;
  shortPeriod: string;
  greetingQuestion: string;
  closingHeadline: string;
  quotes: MascotQuote[];
}

const TIME_VIBES: Record<DayPeriod, TimeVibeBundle> = {
  pagi: {
    period: 'pagi',
    badge: 'VIBE PAGI INI',
    shortPeriod: 'Pagi',
    greetingQuestion: 'Pagi ini mau pemanasan apa?',
    closingHeadline: 'Pagi ini nongkrong di mana?',
    quotes: [
      {
        text: 'Selamat pagi! Sambil ngopi & sarapan bubur, yuk pemanasan otak di Quiz Nusantara!',
        ctaLabel: 'Main Quiz Nusantara →',
        gameId: 'quiz-nusantara',
      },
      {
        text: 'Baru bangun tapi sudah kangen bestie? Gas main Tebak Kata pagi biar melek!',
        ctaLabel: 'Main Tebak Kata →',
        gameId: 'tebak-kata',
      },
      {
        text: 'Pagi cerah enaknya adu ingatan di Memory Card Nusantara sebelum mulai aktivitas!',
        ctaLabel: 'Main Memory Card →',
        gameId: 'memory-card',
      },
      {
        text: 'Tim bubur diaduk atau nggak diaduk? Selesaikan perdebatan pagi ini di Debat Receh!',
        ctaLabel: 'Buka Debat Receh →',
        gameId: 'debat-receh',
      },
      {
        text: 'Sebelum kelas atau kerja mulai, tes refleks jarimu dulu di Tap Secepatnya!',
        ctaLabel: 'Tes Tap Secepatnya →',
        gameId: 'tap-secepatnya',
      },
    ],
  },
  siang: {
    period: 'siang',
    badge: 'VIBE SIANG INI',
    shortPeriod: 'Siang',
    greetingQuestion: 'Istirahat siang enaknya main apa?',
    closingHeadline: 'Siang ini rehat di mana?',
    quotes: [
      {
        text: 'Panas-panas siang gini paling pas minum es teh sambil Tangkap Cilok bareng!',
        ctaLabel: 'Main Tangkap Cilok →',
        gameId: 'tangkap-cilok',
      },
      {
        text: 'Lagi jam istirahat kampus atau kantor? Yuk 3 menit seru-seruan di Tebak Emoji!',
        ctaLabel: 'Main Tebak Emoji →',
        gameId: 'tebak-emoji',
      },
      {
        text: 'Biar nggak ngantuk habis makan siang, gowes kencang dulu di Balap Becak Malioboro!',
        ctaLabel: 'Main Balap Becak →',
        gameId: 'balap-becak',
      },
      {
        text: 'Ajak teman sebelah adu cepat Suit Nusantara — yang kalah traktir es kopi susu!',
        ctaLabel: 'Main Suit Online →',
        gameId: 'suit-online',
      },
      {
        text: 'Lagi bosan nunggu kelas siang? Uji telingamu di 20 rekaman asli Tebak Suara!',
        ctaLabel: 'Main Tebak Suara →',
        gameId: 'tebak-suara',
      },
    ],
  },
  sore: {
    period: 'sore',
    badge: 'VIBE SORE / SENJA',
    shortPeriod: 'Sore',
    greetingQuestion: 'Sore ini mau santai di mana?',
    closingHeadline: 'Sore ini nongkrong di mana?',
    quotes: [
      {
        text: 'Senja mulai turun nih… pas banget buat Balap Kelereng atau ngobrol di Teman Senja!',
        ctaLabel: 'Main Balap Kelereng →',
        gameId: 'balap-kelereng',
      },
      {
        text: 'Pulang kuliah atau kerja paling asik corat-coret santai di Gambar & Tebak!',
        ctaLabel: 'Main Gambar & Tebak →',
        gameId: 'gambar-dan-tebak',
      },
      {
        text: 'Angin sore adem banget, yuk nyanyi bareng teman lintas kota di Karaoke Room!',
        ctaLabel: 'Buka Karaoke Room →',
        gameId: 'karaoke-room',
      },
      {
        text: 'Sore santai bareng bestie: cari tahu siapa yang paling kocak di Si Paling…!',
        ctaLabel: 'Main Si Paling… →',
        gameId: 'si-paling',
      },
      {
        text: 'Keliling 22 kota Indonesia dari Sabang sampai Jayapura lewat Tebak Daerah sore ini!',
        ctaLabel: 'Main Tebak Daerah →',
        gameId: 'tebak-daerah',
      },
    ],
  },
  malam: {
    period: 'malam',
    badge: 'VIBE MALAM INI',
    shortPeriod: 'Malam',
    greetingQuestion: 'Malam ini mau nongkrong di mana?',
    closingHeadline: 'Malam ini nongkrong di mana?',
    quotes: [
      {
        text: 'Yuk mabar Impostor Nusantara atau nongkrong santuy di Angkringan Tugu!',
        ctaLabel: 'Main Impostor Sekarang →',
        gameId: 'impostor-nusantara',
      },
      {
        text: 'Malam-malam paling seru adu akting & tawa bareng bestie di Truth or Dare!',
        ctaLabel: 'Main Truth or Dare →',
        gameId: 'truth-or-dare',
      },
      {
        text: 'Seduh wedang jahe dulu, ayo buka kartu cerita hangat di Angkringan Deep Talk.',
        ctaLabel: 'Buka Deep Talk →',
        gameId: 'angkringan-deep-talk',
      },
      {
        text: 'Kumpulin geng LDR lintas kota dan bikin kisah paling absurd di Cerita Berantai!',
        ctaLabel: 'Main Cerita Berantai →',
        gameId: 'cerita-berantai',
      },
      {
        text: 'Tantang temanmu jelasin kata tanpa keceplosan di Kata Terlarang malam ini!',
        ctaLabel: 'Main Kata Terlarang →',
        gameId: 'kata-terlarang',
      },
    ],
  },
  begadang: {
    period: 'begadang',
    badge: 'VIBE DINI HARI',
    shortPeriod: 'Dini Hari',
    greetingQuestion: 'Masih melek? Yuk ditemenin TEMU!',
    closingHeadline: 'Tengah malam masih sepi?',
    quotes: [
      {
        text: 'Tim begadang hadir! Yuk ngobrol pelan & refleksi bareng di Angkringan Deep Talk.',
        ctaLabel: 'Buka Deep Talk →',
        gameId: 'angkringan-deep-talk',
      },
      {
        text: 'Biar nggak kesepian pas lembur atau nugas, buka Virtual Nongkrong + suara hujan asli!',
        ctaLabel: 'Buka Virtual Nongkrong →',
        gameId: 'virtual-nongkrong',
      },
      {
        text: 'Jam rawan lapar Indomie! Sambil nunggu mie matang, gas main Would You Rather!',
        ctaLabel: 'Main Would You Rather →',
        gameId: 'would-you-rather',
      },
      {
        text: 'Insomnia bareng bestie? Bikin petualangan teks seru di Bikin Cerita Bareng!',
        ctaLabel: 'Main Bikin Cerita →',
        gameId: 'bikin-cerita-bareng',
      },
      {
        text: 'Uji konsentrasi tengah malam dengan sambung kata cepat di Sambung Kata!',
        ctaLabel: 'Main Sambung Kata →',
        gameId: 'sambung-kata',
      },
    ],
  },
};

export function getDayPeriod(date: Date = new Date()): DayPeriod {
  const h = date.getHours();
  if (h >= 4 && h < 11) return 'pagi';
  if (h >= 11 && h < 15) return 'siang';
  if (h >= 15 && h < 18) return 'sore';
  if (h >= 18 && h < 23) return 'malam';
  return 'begadang';
}

export function getCurrentTimeVibe(date: Date = new Date()): TimeVibeBundle {
  return TIME_VIBES[getDayPeriod(date)];
}

export function formatLocalClock(date: Date = new Date()): string {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}
