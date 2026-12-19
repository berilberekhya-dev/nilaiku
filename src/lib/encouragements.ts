// Selly's lines. Warm, short, casual "kamu". Never "gagal" or "buruk".
export const ENCOURAGEMENTS = [
  'Pelan-pelan juga sampai, kok.',
  'Kamu sudah melangkah jauh, lho.',
  'Satu langkah kecil hari ini sudah cukup bagus.',
  'Istirahat sebentar itu bagian dari belajar.',
  'Aku bangga sama usahamu!',
  'Nilai itu cuma satu cerita, kamu jauh lebih dari itu.',
  'Ayo kejar bareng, aku temani!',
  'Belum paham? Gapapa, kita ulang pelan-pelan.',
  'Hari ini kamu sudah berusaha, itu yang penting.',
  'Tarik napas dulu, lalu lanjut lagi.',
  'Kamu lebih kuat dari yang kamu kira.',
  'Setiap soal yang kamu coba bikin kamu makin jago.',
  'Masih ada waktu, dan kamu punya rencana.',
  'Minum air dulu, yuk. Otakmu juga butuh.',
  'Kamu nggak sendirian, kita belajar bareng.',
  'Hari yang berat juga akan lewat.',
  'Kerja kerasmu pasti kelihatan hasilnya.',
  'Bangga banget lihat kamu nggak menyerah.',
  'Satu tugas selesai, satu beban berkurang!',
  'Kamu boleh santai sebentar, kok.',
  'Yang penting terus bergerak, sekecil apa pun.',
  'Mulai dulu saja, nanti juga mengalir.',
  'Kamu sudah melewati hari-hari yang lebih sulit.',
  'Ceria itu menular, ayo senyum dulu!',
  'Sel yang kecil pun bisa membelah jadi besar.',
  'Seperti tunas, kamu tumbuh sedikit demi sedikit.',
  'Hebat, kamu sudah sampai sejauh ini.',
  'Tidur cukup itu bagian dari rencana belajar.',
  'Boleh minta bantuan teman atau dosen, itu pintar.',
  'Hari ini cukup, besok kita lanjut lagi.',
  'Percaya prosesnya, ya.',
  'Setiap kuis adalah latihan untuk ujian berikutnya.',
  'Kamu pantas merayakan usaha kecilmu.',
  'Ada aku di sini, semangat!',
  'Fokus satu hal dulu, yang lain menyusul.',
  'Kamu keren, serius.',
] as const;

/** `random` is Math.random in the app; tests pass their own. */
export const pickEncouragement = (random: () => number = Math.random): string =>
  ENCOURAGEMENTS[
    Math.min(ENCOURAGEMENTS.length - 1, Math.floor(random() * ENCOURAGEMENTS.length))
  ]!;
