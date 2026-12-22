export type SoundEffectId =
  | 'gong'
  | 'telolet'
  | 'kentongan'
  | 'hujan'
  | 'arcade-coin'
  | 'jangkrik'
  | 'bel-sepeda'
  | 'ketuk-pintu'
  | 'petir'
  | 'alarm'
  | 'kucing'
  | 'bersulang';

// ============================================================================
// Rich, Diverse, Culturally Authentic Indonesian Content Decks for TEMU Games
// ============================================================================

export const IMPOSTOR_PAIRS_ID: [string, string][] = [
  ['Nasi Goreng', 'Nasi Uduk'],
  ['Angkringan', 'Warkop'],
  ['Rendang', 'Semur Daging'],
  ['Bali', 'Lombok'],
  ['Ojol', 'Angkot'],
  ['Indomie', 'Bakmi'],
  ['Batik', 'Tenun'],
  ['Es Teh Manis', 'Es Jeruk'],
  ['Bioskop', 'Konser'],
  ['Martabak Manis', 'Terang Bulan'],
  ['Bakso', 'Mie Ayam'],
  ['Sate Ayam', 'Sate Kambing'],
  ['Kopi Susu', 'Matcha Latte'],
  ['Malioboro', 'Braga'],
  ['Kereta Api', 'Bus AKAP'],
  ['Alfamart', 'Indomaret'],
  ['Becak', 'Delman'],
  ['Pempek', 'Siomay'],
  ['Seblak', 'Baso Aci'],
  ['Gudeg', 'Rawon'],
  ['Candi Borobudur', 'Candi Prambanan'],
  ['Danau Toba', 'Danau Singkarak'],
  ['Komodo', 'Biawak'],
  ['Wayang Kulit', 'Wayang Golek'],
  ['Angklung', 'Gamelan'],
  ['Skripsi', 'Magang'],
  ['Kosan', 'Kontrakan'],
  ['Hujan Sore', 'Senja Pantai'],
  ['Kartu Remi', 'Uno'],
  ['Pisang Goreng', 'Tahu Crispy'],
  ['Wedang Jahe', 'Bajigur'],
  ['Karaoke', 'Nobar'],
  ['Soto Ayam', 'Soto Betawi'],
  ['Pecel Lele', 'Ayam Penyet'],
  ['Kue Cubit', 'Pukis'],
  ['Kerupuk Putih', 'Emping'],
  ['Nasi Kuning', 'Nasi Liwet'],
  ['Pantai Kuta', 'Pantai Parangtritis'],
  ['Gunung Bromo', 'Gunung Rinjani'],
  ['KRL Commuter', 'MRT Jakarta'],
  ['Pasar Malam', 'Car Free Day'],
  ['Kucing Oren', 'Kucing Kampung'],
  ['Es Cendol', 'Es Doger'],
  ['Gado-Gado', 'Ketoprak'],
  ['Batagor', 'Cimol'],
  ['Sambal Terasi', 'Sambal Matah'],
  ['Lumpia', 'Risoles'],
  ['Bakpia', 'Bika Ambon'],
];

export const DRAW_WORDS_ID: string[] = [
  'Sate Ayam',
  'Becak',
  'Kopi Susu',
  'Wayang',
  'Candi Borobudur',
  'Komodo',
  'Gerobak Bakso',
  'Gitar Akustik',
  'Layang-Layang',
  'Pantai Senja',
  'Nasi Tumpeng',
  'Angklung',
  'Kereta Cepat',
  'Payung Hujan',
  'Martabak',
  'Kucing Oren',
  'Lampu Lentera',
  'Gunung Berapi',
  'Perahu Pinisi',
  'Tugu Jogja',
  'Monas',
  'Es Kelapa Muda',
  'Tahu Bulat',
  'Bola Kelereng',
  'Headphone',
  'Mikrofon Karaoke',
  'Rumah Gadang',
  'Burung Cenderawasih',
  'Durian',
  'Sepeda Onthel',
  'Mie Goreng Telor',
  'Ransel Kuliah',
  'Kerupuk Kaleng',
  'Sandal Jepit',
  'Pohon Kelapa',
  'Jembatan Ampera',
  'Bunga Rafflesia',
  'Kapal Feri',
  'Piring Sate',
  'Gelas Es Teh',
  'Kacamata Hitam',
  'Bola Sepak',
  'Kue Lapis',
  'Kompor Angkringan',
  'Lampu Jalan',
  'Bintang Jatuh',
  'Kipas Bambu',
  'Botol Tumbler',
];

export const QUIZ_NUSANTARA_POOL = [
  {
    q: 'Makanan khas Palembang berbahan ikan tenggiri dengan kuah cuko adalah?',
    options: ['Pempek', 'Otak-otak', 'Tekwan', 'Siomay'],
    answer: 0,
    fact: 'Pempek punya banyak varian seperti kapal selam, lenjer, dan adaan.',
  },
  {
    q: 'Alat musik bambu tradisional dari Jawa Barat yang diakui UNESCO adalah?',
    options: ['Sasando', 'Angklung', 'Kolintang', 'Tifa'],
    answer: 1,
    fact: 'Angklung diakui UNESCO sebagai Warisan Budaya Takbenda sejak 2010.',
  },
  {
    q: 'Habitat asli komodo berada di provinsi mana?',
    options: ['Bali', 'Nusa Tenggara Barat', 'Nusa Tenggara Timur', 'Maluku'],
    answer: 2,
    fact: 'Taman Nasional Komodo terletak di Manggarai Barat, NTT.',
  },
  {
    q: 'Kota di Jawa Barat yang dijuluki "Kota Hujan" adalah?',
    options: ['Bandung', 'Bogor', 'Garut', 'Cirebon'],
    answer: 1,
    fact: 'Bogor punya curah hujan sangat tinggi hampir sepanjang tahun.',
  },
  {
    q: 'Rumah adat Tongkonan dengan atap melengkung megah berasal dari suku?',
    options: ['Minangkabau', 'Toraja', 'Dayak', 'Batak'],
    answer: 1,
    fact: 'Tongkonan adalah rumah adat masyarakat Toraja, Sulawesi Selatan.',
  },
  {
    q: 'Danau vulkanik terbesar di Indonesia dan Asia Tenggara adalah?',
    options: ['Danau Singkarak', 'Danau Toba', 'Danau Sentani', 'Danau Poso'],
    answer: 1,
    fact: 'Danau Toba di Sumatera Utara memiliki Pulau Samosir di tengahnya.',
  },
  {
    q: 'Alat musik petik berbentuk daun lontar dari Pulau Rote, NTT disebut?',
    options: ['Sasando', 'Sape', 'Kecapi', 'Gambus'],
    answer: 0,
    fact: 'Sasando memakai daun lontar sebagai resonator suaranya.',
  },
  {
    q: 'Sup daging berkuah hitam khas Jawa Timur yang memakai kluwek adalah?',
    options: ['Soto Lamongan', 'Rawon', 'Coto Makassar', 'Empal Gentong'],
    answer: 1,
    fact: 'Warna hitam pekat dan aroma gurih khas Rawon berasal dari biji kluwek.',
  },
  {
    q: 'Tari Saman yang terkenal dengan gerakan tepuk tangan super kompak berasal dari?',
    options: ['Aceh', 'Sumatera Barat', 'Riau', 'Lampung'],
    answer: 0,
    fact: 'Tari Saman berasal dari Suku Gayo di Aceh dan diakui UNESCO.',
  },
  {
    q: 'Kapal layar kayu tradisional legendaris buatan pelaut Bugis-Makassar bernama?',
    options: ['Jukung', 'Pinisi', 'Cadik', 'Kora-kora'],
    answer: 1,
    fact: 'Seni pembuatan perahu Pinisi dari Sulawesi Selatan masuk daftar warisan UNESCO.',
  },
  {
    q: 'Kota di Jawa Tengah yang dijuluki "Kota Lumpia" adalah?',
    options: ['Solo', 'Semarang', 'Pekalongan', 'Tegal'],
    answer: 1,
    fact: 'Lumpia Semarang berisi rebung, telur, dan udang dengan saus kental manis.',
  },
  {
    q: 'Kawah gunung di Banyuwangi yang terkenal dengan fenomena api biru (blue fire) adalah?',
    options: ['Kawah Putih', 'Kawah Sikidang', 'Kawah Ijen', 'Kawah Bromo'],
    answer: 2,
    fact: 'Blue fire Kawah Ijen hanya ada di dua lokasi permanen di dunia!',
  },
  {
    q: 'Makanan pokok tradisional dari tepung sagu yang kenyal khas Maluku dan Papua adalah?',
    options: ['Tinutuan', 'Papeda', 'Binte Biluhuta', 'Kapurung'],
    answer: 1,
    fact: 'Papeda paling nikmat disantap bersama ikan kuah kuning.',
  },
  {
    q: 'Pulau tujuan wisata bahari kelas dunia di Papua Barat Daya yang terkenal dengan gugusan karstnya adalah?',
    options: ['Wakatobi', 'Derawan', 'Raja Ampat', 'Karimunjawa'],
    answer: 2,
    fact: 'Raja Ampat memiliki keanekaragaman terumbu karang tertinggi di dunia.',
  },
  {
    q: 'Minuman tradisional khas Sunda yang hangat dengan santan, gula aren, dan jahe disebut?',
    options: ['Bajigur', 'Es Doger', 'Bir Pletok', 'Sarabba'],
    answer: 0,
    fact: 'Bajigur biasanya ditemani kacang rebus atau pisang rebus saat hujan.',
  },
  {
    q: 'Candi Hindu terbesar di Indonesia yang terletak di perbatasan Yogyakarta dan Jawa Tengah adalah?',
    options: ['Candi Mendut', 'Candi Prambanan', 'Candi Sewu', 'Candi Dieng'],
    answer: 1,
    fact: 'Candi Prambanan dibangun abad ke-9 dan didedikasikan untuk Trimurti.',
  },
  {
    q: 'Bubur Manado yang kaya sayuran seperti bayam, kangkung, jagung, dan labu kuning disebut?',
    options: ['Tinutuan', 'Bassang', 'Bubur Kampiun', 'Bubur Sumsum'],
    answer: 0,
    fact: 'Tinutuan adalah sarapan sehat ikonik dari Sulawesi Utara.',
  },
  {
    q: 'Burung endemik Papua yang dijuluki "Bird of Paradise" karena bulunya indah adalah?',
    options: ['Jalak Bali', 'Elang Jawa', 'Cenderawasih', 'Maleo'],
    answer: 2,
    fact: 'Cenderawasih hidup di hutan hujan Papua dan Kepulauan Maluku.',
  },
  {
    q: 'Kota di Jawa Timur yang terkenal dengan apel, udara sejuk, dan julukan Kota Pendidikan adalah?',
    options: ['Kediri', 'Malang', 'Jember', 'Madiun'],
    answer: 1,
    fact: 'Malang Raya terkenal dengan kawasan wisata Batu, bakso Malang, dan banyak kampus besar.',
  },
  {
    q: 'Kain tenun ikat khas Nusa Tenggara Timur yang motifnya sarat filosofi adat disebut?',
    options: ['Songket', 'Ulos', 'Tenun Ikat', 'Sasirangan'],
    answer: 2,
    fact: 'Setiap pulau di NTT seperti Sumba, Flores, dan Timor punya motif tenun khas sendiri.',
  },
  {
    q: 'Pasar terapung terkenal di atas sungai Barito berada di provinsi?',
    options: ['Kalimantan Selatan', 'Kalimantan Timur', 'Kalimantan Barat', 'Riau'],
    answer: 0,
    fact: 'Pasar Terapung Lok Baintan di Banjarmasin sudah ada sejak ratusan tahun lalu.',
  },
  {
    q: 'Minuman rempah hangat khas Betawi tanpa alkohol yang berwarna merah dari kayu secang adalah?',
    options: ['Sekoteng', 'Bir Pletok', 'Bandrek', 'STJM'],
    answer: 1,
    fact: 'Meski namanya Bir Pletok, minuman ini 100% halal dari jahe, serai, dan kayu secang.',
  },
  {
    q: 'Bunga raksasa endemik Bengkulu dan Sumatera yang tidak memiliki daun maupun akar sejati adalah?',
    options: ['Anggrek Bulan', 'Rafflesia Arnoldii', 'Edelweis Jawa', 'Bunga Bangkai'],
    answer: 1,
    fact: 'Diameter bunga Rafflesia Arnoldii bisa mencapai lebih dari 1 meter!',
  },
  {
    q: 'Jembatan megah berwarna merah yang menjadi ikon Kota Palembang di atas Sungai Musi bernama?',
    options: ['Jembatan Barito', 'Jembatan Ampera', 'Jembatan Suramadu', 'Jembatan Mahakam'],
    answer: 1,
    fact: 'Jembatan Ampera diresmikan tahun 1965 dan dulu bagian tengahnya bisa diangkat untuk kapal besar.',
  },
  {
    q: 'Kain tenun tradisional khas Suku Batak di Sumatera Utara yang sering dipakai dalam upacara adat adalah?',
    options: ['Songket', 'Ulos', 'Lurik', 'Gringsing'],
    answer: 1,
    fact: 'Ulos melambangkan kehangatan, kasih sayang, dan doa restu dalam budaya Batak.',
  },
  {
    q: 'Gunung berapi aktif paling ikonik di Jawa Timur dengan hamparan lautan pasir luas adalah?',
    options: ['Gunung Bromo', 'Gunung Slamet', 'Gunung Merbabu', 'Gunung Kerinci'],
    answer: 0,
    fact: 'Gunung Bromo berada di kawasan Taman Nasional Bromo Tengger Semeru.',
  },
  {
    q: 'Makanan khas Solo berupa nasi gurih dengan sayur labu siam, suwiran ayam, dan areh santan adalah?',
    options: ['Nasi Liwet', 'Nasi Megono', 'Nasi Gandul', 'Nasi Jamblang'],
    answer: 0,
    fact: 'Nasi Liwet Solo biasanya disajikan di atas pincuk daun pisang yang wangi.',
  },
  {
    q: 'Sungai terpanjang di Indonesia yang mengalir melintasi Kalimantan Barat adalah?',
    options: ['Sungai Musi', 'Sungai Kapuas', 'Sungai Mahakam', 'Sungai Bengawan Solo'],
    answer: 1,
    fact: 'Panjang Sungai Kapuas mencapai sekitar 1.143 kilometer!',
  },
  {
    q: 'Pulau kecil di Sulawesi Utara yang terkenal sebagai taman laut wisata menyelam kelas dunia adalah?',
    options: ['Pulau Weh', 'Pulau Bunaken', 'Pulau Rubiah', 'Pulau Menjangan'],
    answer: 1,
    fact: 'Taman Nasional Bunaken memiliki dinding terumbu karang vertikal yang spektakuler.',
  },
  {
    q: 'Kue khas Medan berwarna kuning bersarang lembut dengan aroma pandan dan serai adalah?',
    options: ['Lapis Legit', 'Bika Ambon', 'Kue Lumpur', 'Bolu Meranti'],
    answer: 1,
    fact: 'Meski bernama Ambon, Bika Ambon adalah oleh-oleh legendaris dari Medan, Sumatera Utara.',
  },
  {
    q: 'Tari tradisional asal Bali yang biasanya dibawakan penari perempuan sebagai tarian penyambutan adalah?',
    options: ['Tari Pendet', 'Tari Piring', 'Tari Tor-Tor', 'Tari Jaipong'],
    answer: 0,
    fact: 'Tari Pendet awalnya merupakan tari pemujaan di pura sebelum berkembang jadi tari selamat datang.',
  },
  {
    q: 'Alat musik perkusi kayu tradisional khas Minahasa, Sulawesi Utara disebut?',
    options: ['Kolintang', 'Talempong', 'Kendang', 'Tifa'],
    answer: 0,
    fact: 'Kolintang terbuat dari kayu lokal ringan yang menghasilkan nada hangat dan merdu.',
  },
  {
    q: 'Puncak gunung tertinggi di Indonesia yang diselimuti salju abadi di Papua adalah?',
    options: ['Puncak Semeru', 'Puncak Rinjani', 'Puncak Jaya / Carstensz', 'Puncak Kerinci'],
    answer: 2,
    fact: 'Puncak Jaya (4.884 mdpl) adalah salah satu dari Seven Summits dunia!',
  },
  {
    q: 'Kuliner khas Cirebon berupa nasi bungkus daun jati dengan puluhan pilihan lauk prasmanan adalah?',
    options: ['Nasi Lengko', 'Nasi Jamblang', 'Nasi Bogana', 'Nasi Krawu'],
    answer: 1,
    fact: 'Daun jati membuat nasi Jamblang tetap pulen dan harum lebih lama.',
  },
  {
    q: 'Kota di Jawa Tengah yang terkenal dengan julukan "Kota Batik" sekaligus jalur pantura adalah?',
    options: ['Magelang', 'Pekalongan', 'Salatiga', 'Kudus'],
    answer: 1,
    fact: 'Pekalongan bahkan memiliki Museum Batik Nasional dan motif pesisiran yang kaya warna.',
  },
  {
    q: 'Makanan khas Makassar yang terbuat dari pisang kepok pipih dibakar dan disiram saus gula merah durian adalah?',
    options: ['Pisang Molen', 'Pisang Epe', 'Kolak Pisang', 'Es Pisang Ijo'],
    answer: 1,
    fact: 'Pisang Epe paling asik dinikmati sore-sore di sepanjang Pantai Losari!',
  },
  {
    q: 'Rumah adat khas Minangkabau di Sumatera Barat yang atapnya runcing menyerupai tanduk kerbau disebut?',
    options: ['Rumah Limas', 'Rumah Gadang', 'Rumah Joglo', 'Rumah Honai'],
    answer: 1,
    fact: 'Atap melengkung Rumah Gadang disebut gonjong dan tahan terhadap gempa.',
  },
  {
    q: 'Kota paling barat di Indonesia yang memiliki tugu "Kilometer Nol" berada di pulau?',
    options: ['Pulau Nias', 'Pulau Weh (Sabang)', 'Pulau Bintan', 'Pulau Batam'],
    answer: 1,
    fact: 'Sabang di Pulau Weh, Aceh adalah titik paling barat Nusantara.',
  },
  {
    q: 'Sambal mentah segar khas Bali dengan irisan bawang merah, serai, daun jeruk, dan minyak kelapa adalah?',
    options: ['Sambal Roa', 'Sambal Matah', 'Sambal Ijo', 'Sambal Dabu-Dabu'],
    answer: 1,
    fact: 'Kata "matah" dalam bahasa Bali berarti mentah karena semua bahannya segar tanpa diulek.',
  },
];

export const TEBAK_KATA_POOL = [
  { word: 'MARTABAK MANIS', clues: ['Dimakan malam hari', 'Isinya bisa cokelat keju atau kacang', 'Di Jawa Timur sering disebut terang bulan'] },
  { word: 'ANGKRINGAN', clues: ['Ada gerobak & terpal', 'Jual nasi kucing dan sate usus', 'Identik dengan Yogyakarta & Solo'] },
  { word: 'OJOL', clues: ['Pakai jaket hijau atau oranye', 'Bisa antar makanan dan penumpang', 'Sering tanya: "Sesuai titik ya kak?"'] },
  { word: 'WAYANG KULIT', clues: ['Pertunjukan tradisional Jawa', 'Dimainkan oleh seorang dalang', 'Menggunakan layar putih & bayangan'] },
  { word: 'KARTU REMI', clues: ['Sering dimainkan saat nongkrong atau begadang', 'Ada simbol hati, sekop, keriting, wajik', 'Berisi 52 lembar kartu'] },
  { word: 'TAHU BULAT', clues: ['Dijual di mobil bak terbuka pakai pengeras suara', 'Digoreng dadakan lima ratusan', 'Bentuknya bundar kopong renyah'] },
  { word: 'SEBLAK', clues: ['Kuliner pedas viral khas Bandung', 'Bahan utamanya kerupuk basah & kencur', 'Bisa pilih level kepedasan dan aneka topping'] },
  { word: 'KOPI JOSS', clues: ['Minuman unik khas sekitar Stasiun Tugu', 'Disajikan dengan arang panas membara di dalamnya', 'Pas banget diminum malam hari di Jogja'] },
  { word: 'MUDIK', clues: ['Tradisi tahunan menjelang Lebaran', 'Pulang ke kampung halaman ramai-ramai', 'Identik dengan macet jalur pantura & oleh-oleh'] },
  { word: 'NASI PADANG', clues: ['Bungkusnya biasanya porsinya lebih banyak', 'Ada daun singkong, sambal ijo, dan rendang', 'Berasal dari Sumatera Barat'] },
  { word: 'WARNET', clues: ['Tempat legendaris main game online anak 2000-an', 'Bayarnya per jam atau paket malam', 'Sering pesan mie instan sambil push rank'] },
  { word: 'GORENGAN', clues: ['Cemilan sejuta umat dari bakwan sampai mendoan', 'Paling cocok dimakan bareng cabai rawit', 'Biasanya dibungkus kantong kertas atau plastik'] },
  { word: 'BUBUR AYAM', clues: ['Menu sarapan pagi yang memicu debat nasional', 'Ada kubu diaduk dan tidak diaduk', 'Pakai kerupuk, kacang kedelai, dan suwiran ayam'] },
  { word: 'POS RONDA', clues: ['Tempat kumpul warga jaga malam di kampung', 'Biasanya ada kentongan bambu dan catur', 'Ditemani kopi hitam dan kacang rebus'] },
  { word: 'PASAR MALAM', clues: ['Ada bianglala warna-warni dan ombak banyu', 'Banyak jajanan gulali sampai arum manis', 'Buka meriah setelah matahari terbenam'] },
  { word: 'KUCING OREN', clues: ['Hewan peliharaan penuh meme di media sosial', 'Terkenal punya sifat paling barbar dan berani', 'Sering muncul santai di warung makan'] },
  { word: 'CAR FREE DAY', clues: ['Ramai setiap Minggu pagi di jalan protokol', 'Banyak orang jogging, sepedaan, lalu jajan', 'Kendaraan bermotor dilarang lewat sementara'] },
  { word: 'KERUPUK KALENG', clues: ['Wajib ada di meja warung makan Indonesia', 'Wadahnya kotak biru atau hijau dari seng', 'Bentuknya putih keriting dan bunyinya kriuk'] },
  { word: 'SANDAL JEPIT', clues: ['Alas kaki sejuta umat yang sering tertukar di masjid', 'Harganya murah tapi awet luar biasa', 'Sering dipakai buat keluar beli galon atau ke warung'] },
  { word: 'ES CENDOL', clues: ['Minuman segar dengan butiran hijau kenyal', 'Pakai santan gurih dan gula merah cair', 'Di Jawa sering juga disebut es dawet'] },
  { word: 'KANTIN KAMPUS', clues: ['Tempat kumpul mahasiswa di jam kosong kuliah', 'Menunya ramah dompet akhir bulan', 'Ada suara kipas angin dan gosip tugas dosen'] },
  { word: 'ANGKOT', clues: ['Transportasi umum warna-warni di jalanan kota', 'Penumpangnya duduk saling berhadapan', 'Kalau mau turun tinggal bilang: "Kiri, Bang!"'] },
  { word: 'BATAGOR', clues: ['Singkatan dari bakso tahu goreng khas Bandung', 'Disiram bumbu kacang kental dan perasan jeruk limau', 'Renyaah di luar, gurih di dalam'] },
  { word: 'KEMBANG API', clues: ['Menyala warna-warni di langit malam tahun baru', 'Bunyinya menggelegar tapi indah dilihat', 'Sering direkam buat story media sosial'] },
  { word: 'PERPUSTAKAAN', clues: ['Tempat paling tenang buat nugas atau baca buku', 'Dilarang berisik dan makan di dalam ruangan', 'AC-nya dingin banget bikin betah'] },
  { word: 'SAMBAL MATAH', clues: ['Sambal segar khas Pulau Dewata Bali', 'Bahannya diiris tipis tidak diulek', 'Wangi serai, daun jeruk, dan bawang merah'] },
  { word: 'BECAK', clues: ['Kendaraan roda tiga tanpa mesin yang dikayuh', 'Penumpangnya duduk santai di depan', 'Masih banyak ditemui di Malioboro dan Solo'] },
  { word: 'TUMPENG', clues: ['Nasi kuning berbentuk kerucut tinggi', 'Biasanya ada saat acara syukuran atau ulang tahun', 'Dikelilingi lauk ayam, perkedel, dan urap'] },
  { word: 'MIE AYAM', clues: ['Semangkuk mie kenyal dengan potongan ayam manis gurih', 'Ada pangsit goreng, sawi hijau, dan kuah kaldu terpisah', 'Sering ditambah bakso atau ceker'] },
  { word: 'LAYANG-LAYANG', clues: ['Dimainkan di lapangan saat sore hari berangin', 'Rangkanya dari bambu tipis dan kertas warna', 'Punya benang gelasan buat adu di langit'] },
  { word: 'WEDANG RONDE', clues: ['Minuman jahe hangat khas malam hari', 'Isinya bola ketan isi kacang, kolang-kaling, dan roti', 'Paling nikmat saat udara dingin atau hujan'] },
];

export const SIAPA_AKU_POOL = [
  {
    answer: 'Komodo',
    options: ['Komodo', 'Cenderawasih', 'Orangutan', 'Harimau Sumatera'],
    qa: [
      { q: 'Apakah aku bisa terbang?', a: 'Tidak' },
      { q: 'Apakah aku reptil terbesar di dunia?', a: 'Ya!' },
      { q: 'Apakah rumahku di Nusa Tenggara Timur?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Tukang Nasi Goreng Tek-Tek',
    options: ['Barista Kopi', 'Tukang Nasi Goreng Tek-Tek', 'Masinis Kereta', 'Dalang'],
    qa: [
      { q: 'Apakah aku sering muncul malam hari?', a: 'Ya!' },
      { q: 'Apakah aku identik dengan bunyi wajan besi?', a: 'Ya!' },
      { q: 'Apakah aku bawa gerobak keliling komplek?', a: 'Ya!' },
    ],
  },
  {
    answer: 'B.J. Habibie',
    options: ['B.J. Habibie', 'R.A. Kartini', 'Jenderal Soedirman', 'Ki Hajar Dewantara'],
    qa: [
      { q: 'Apakah aku dijuluki Bapak Teknologi Indonesia?', a: 'Ya!' },
      { q: 'Apakah aku merancang pesawat N-250?', a: 'Ya!' },
      { q: 'Apakah aku lahir di Parepare, Sulawesi Selatan?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Gatotkaca',
    options: ['Arjuna', 'Gatotkaca', 'Semar', 'Werkudara'],
    qa: [
      { q: 'Apakah aku tokoh pewayangan?', a: 'Ya!' },
      { q: 'Apakah aku bisa terbang di angkasa?', a: 'Ya!' },
      { q: 'Apakah aku dijuluki otot kawat tulang besi?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Durian',
    options: ['Mangga', 'Salak', 'Durian', 'Rambutan'],
    qa: [
      { q: 'Apakah kulitku berduri tajam?', a: 'Ya!' },
      { q: 'Apakah aromaku sangat menyengat sampai dilarang di hotel?', a: 'Ya!' },
      { q: 'Apakah aku dijuluki Raja Buah di Asia Tenggara?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Becak',
    options: ['Angkot', 'Becak', 'Bajaj', 'Delman'],
    qa: [
      { q: 'Apakah aku memakai mesin bensin?', a: 'Tidak' },
      { q: 'Apakah aku punya tiga roda dan dikayuh?', a: 'Ya!' },
      { q: 'Apakah aku ikonik di jalanan Malioboro?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Orangutan',
    options: ['Bekantan', 'Orangutan', 'Tarsius', 'Anoa'],
    qa: [
      { q: 'Apakah aku hidup di pepohonan Kalimantan & Sumatera?', a: 'Ya!' },
      { q: 'Apakah buluku berwarna cokelat kemerahan?', a: 'Ya!' },
      { q: 'Apakah namaku berarti "manusia hutan"?', a: 'Ya!' },
    ],
  },
  {
    answer: 'R.A. Kartini',
    options: ['Cut Nyak Dien', 'Dewi Sartika', 'R.A. Kartini', 'Martha Christina Tiahahu'],
    qa: [
      { q: 'Apakah aku berasal dari Jepara, Jawa Tengah?', a: 'Ya!' },
      { q: 'Apakah hari lahirku diperingati setiap 21 April?', a: 'Ya!' },
      { q: 'Apakah bukuku berjudul Habis Gelap Terbitlah Terang?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Candi Borobudur',
    options: ['Candi Prambanan', 'Candi Borobudur', 'Monas', 'Istana Maimun'],
    qa: [
      { q: 'Apakah aku berada di Magelang, Jawa Tengah?', a: 'Ya!' },
      { q: 'Apakah aku punya ratusan stupa dan patung Buddha?', a: 'Ya!' },
      { q: 'Apakah aku candi Buddha terbesar di dunia?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Rendang',
    options: ['Gulai', 'Sate Padang', 'Rendang', 'Dendeng Balado'],
    qa: [
      { q: 'Apakah aku dimasak berjam-jam dengan santan dan rempah?', a: 'Ya!' },
      { q: 'Apakah aku pernah dinobatkan makanan terenak di dunia?', a: 'Ya!' },
      { q: 'Apakah aku kebanggaan kuliner Minangkabau?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Angklung',
    options: ['Gamelan', 'Angklung', 'Kolintang', 'Sasando'],
    qa: [
      { q: 'Apakah aku terbuat dari bambu?', a: 'Ya!' },
      { q: 'Apakah cara memainkanku dengan digoyangkan?', a: 'Ya!' },
      { q: 'Apakah aku berasal dari tanah Sunda?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Barista Kopi Susu',
    options: ['Chef Restoran', 'Barista Kopi Susu', 'Kasir Minimarket', 'Kurir Paket'],
    qa: [
      { q: 'Apakah aku akrab dengan mesin espresso dan gula aren?', a: 'Ya!' },
      { q: 'Apakah aku sering menulis nama pelanggan di gelas plastik?', a: 'Ya!' },
      { q: 'Apakah tempat kerjaku favorit anak Gen Z nugas?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Cenderawasih',
    options: ['Merak', 'Cenderawasih', 'Jalak Bali', 'Elang Jawa'],
    qa: [
      { q: 'Apakah aku bisa terbang?', a: 'Ya!' },
      { q: 'Apakah buluku sangat berwarna-warni indah?', a: 'Ya!' },
      { q: 'Apakah habitat asliku di Papua?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Kurir Paket',
    options: ['Supir Ojol', 'Kurir Paket', 'Petugas Parkir', 'Satpam'],
    qa: [
      { q: 'Apakah aku sering teriak "Pakeeet!" di depan pagar?', a: 'Ya!' },
      { q: 'Apakah aku bawa karung besar di belakang motor?', a: 'Ya!' },
      { q: 'Apakah aku ditunggu-tunggu pas tanggal kembar?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Raja Ampat',
    options: ['Bunaken', 'Raja Ampat', 'Wakatobi', 'Labuan Bajo'],
    qa: [
      { q: 'Apakah aku tempat wisata bahari di timur Indonesia?', a: 'Ya!' },
      { q: 'Apakah aku terkenal dengan gugusan pulau karst dari atas bukit?', a: 'Ya!' },
      { q: 'Apakah aku ada di Papua Barat Daya?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Kerupuk Kaleng',
    options: ['Rempeyek', 'Kerupuk Kaleng', 'Emping', 'Kripik Singkong'],
    qa: [
      { q: 'Apakah aku renyah dan putih keriting?', a: 'Ya!' },
      { q: 'Apakah aku hampir selalu ada di warung nasi goreng & bakso?', a: 'Ya!' },
      { q: 'Apakah rumahku kaleng kotak berwarna biru?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Ki Hajar Dewantara',
    options: ['Ir. Soekarno', 'Ki Hajar Dewantara', 'Moh. Hatta', 'Pattimura'],
    qa: [
      { q: 'Apakah aku Bapak Pendidikan Nasional Indonesia?', a: 'Ya!' },
      { q: 'Apakah aku mendirikan Taman Siswa?', a: 'Ya!' },
      { q: 'Apakah semboyanku Tut Wuri Handayani?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Sate Madura',
    options: ['Sate Padang', 'Sate Madura', 'Sate Lilit', 'Sate Maranggi'],
    qa: [
      { q: 'Apakah aku ditusuk bambu lalu dibakar di atas arang?', a: 'Ya!' },
      { q: 'Apakah bumbuku kacang kental dicampur kecap manis & bawang merah?', a: 'Ya!' },
      { q: 'Apakah gerobakku berbentuk mirip perahu?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Monas',
    options: ['Tugu Jogja', 'Monas', 'Jam Gadang', 'Gedung Sate'],
    qa: [
      { q: 'Apakah aku menara tinggi di tengah lapangan luas?', a: 'Ya!' },
      { q: 'Apakah di puncakku ada lidah api berlapis emas?', a: 'Ya!' },
      { q: 'Apakah aku ikon utama ibu kota Jakarta?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Bekantan',
    options: ['Tarsius', 'Bekantan', 'Siamang', 'Lutung'],
    qa: [
      { q: 'Apakah aku primata endemik Pulau Kalimantan?', a: 'Ya!' },
      { q: 'Apakah ciri khasku adalah hidung yang besar dan panjang?', a: 'Ya!' },
      { q: 'Apakah aku jago berenang di sungai bakau?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Pempek Kapal Selam',
    options: ['Siomay Bandung', 'Pempek Kapal Selam', 'Tekwan', 'Otak-Otak'],
    qa: [
      { q: 'Apakah aku berbahan dasar ikan dan tepung sagu?', a: 'Ya!' },
      { q: 'Apakah di dalam perutku ada sebutir telur utuh?', a: 'Ya!' },
      { q: 'Apakah aku disiram kuah cuko cokelat asam pedas?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Jam Gadang',
    options: ['Monas', 'Jam Gadang', 'Lawang Sewu', 'Tugu Pahlawan'],
    qa: [
      { q: 'Apakah aku menara jam bersejarah setinggi 26 meter?', a: 'Ya!' },
      { q: 'Apakah atapku berbentuk rumah adat Minangkabau?', a: 'Ya!' },
      { q: 'Apakah aku berdiri di jantung Kota Bukittinggi?', a: 'Ya!' },
    ],
  },
  {
    answer: 'Kucing Oren',
    options: ['Hamster', 'Kucing Oren', 'Burung Lovebird', 'Kura-Kura'],
    qa: [
      { q: 'Apakah aku terkenal paling berani dan suka bikin ulah di internet?', a: 'Ya!' },
      { q: 'Apakah buluku berwarna jingga belang?', a: 'Ya!' },
      { q: 'Apakah aku suka tidur santai di atas jok motor orang?', a: 'Ya!' },
    ],
  },
];

export const TOD_POOL = {
  truth: [
    'Makanan Indonesia apa yang semua orang suka tapi diam-diam kamu kurang suka?',
    'Pernah salah kirim chat ke grup kampus/kantor? Ceritain kejadiannya!',
    'Siapa teman online pertama yang bikin kamu betah nongkrong lama?',
    'Lagu galau apa yang diam-diam kamu hafal liriknya di luar kepala?',
    'Kalau bisa teleportasi ke 1 kota di Indonesia malam ini, mau ke mana dan makan apa?',
    'Apa alasan paling konyol yang pernah kamu pakai buat batalin janji nongkrong?',
    'Berapa lama rekor kamu begadang demi nonton maraton atau push rank?',
    'Kalau saldo rekeningmu tiba-tiba tambah 100 juta, hal absurd pertama yang dibeli apa?',
    'Pernah ketahuan ngomong sendiri atau konser di kamar mandi?',
    'Kebiasaan unik apa yang cuma kamu lakukan kalau lagi sendirian di kos/kamar?',
    'Apa hal yang paling bikin kamu kangen masa SMA/kuliah?',
    'Siapa artis atau karakter anime yang dulu jadi panutanmu banget?',
    'Momen paling bikin malu tapi sekarang jadi lucu kalau diingat apa?',
    'Kalau hidupmu dijadikan judul film Indonesia, judulnya bakal apa?',
    'Siapa teman yang paling jago bikin kamu ketawa padahal lagi bete banget?',
    'Pernah pura-pura sibuk main HP biar nggak canggung di tempat umum?',
    'Benda paling random apa yang selalu ada di dalam tasmu sekarang?',
    'Pernah nggak ketiduran saat kelas online atau rapat dan baru bangun pas sudah bubar?',
    'Apa makanan yang menurutmu overrated tapi takut bilang ke orang-orang?',
    'Kalau disuruh tinggal di satu kota Indonesia selama setahun penuh, pilih kota mana?',
    'Apa skill sepele yang diam-diam kamu banggakan banget?',
    'Pernah salah panggil orang asing di jalan dikira teman sendiri?',
    'Kalau bisa makan malam bareng satu tokoh sejarah Indonesia, mau ngobrol sama siapa?',
  ],
  dare: [
    'Tirukan suara abang tukang bakso atau tahu bulat lewat depan rumah selama 5 detik!',
    'Buat pantun 2 baris spontan tentang kopi atau hujan sekarang juga.',
    'Puji 1 orang di room ini dengan gaya komentator bola liga malam!',
    'Sebutkan 6 nama jajanan pasar Indonesia dalam 8 detik tanpa berhenti.',
    'Ubah nada bicaramu jadi penyiar radio larut malam untuk 1 kalimat berikutnya!',
    'Sebutkan 5 kota di luar Pulau Jawa secepat mungkin dalam 6 detik!',
    'Nyanyikan 1 baris lagu daerah Indonesia dengan gaya opera dramatis.',
    'Baca kalimat "Kuku kaki kakak kakekku kaku-kaku" 2 kali cepat tanpa belibet!',
    'Ceritakan menu makan terakhirmu seolah-olah kamu food vlogger terkenal.',
    'Tirukan suara klakson bus telolet atau kentongan ronda malam!',
    'Beri nama geng tongkrongan baru untuk room ini lengkap dengan slogannya.',
    'Tebak makanan favorit orang sebelah/teman di room dalam 1 kesempatan!',
    'Ucapkan "Teman jauh serasa dekat" dengan 3 ekspresi emosi berbeda (senang, dramatis, bisik).',
    'Buat iklan 5 detik mempromosikan sandal jepit sebagai barang mewah!',
    'Sebutkan 5 merek jajanan warung legendaris dalam 6 detik tanpa jeda!',
    'Berikan kata-kata motivasi absurd bergaya anak senja dengan nada super serius.',
    'Ceritakan rencana akhir pekanmu tapi setiap kalimat harus diakhiri kata "mantap".',
    'Tirukan suara notifikasi HP atau suara pintu minimarket saat orang masuk!',
    'Sebutkan 4 makanan yang berawalan huruf S dalam 5 detik!',
    'Ucapkan terima kasih ke teman di sebelahmu / di room seolah baru menang piala Oscar.',
    'Nyanyikan potongan lagu ulang tahun versi sangat pelan dan misterius.',
    'Sebutkan 5 nama pulau di Indonesia selain Jawa dan Sumatera dalam 7 detik!',
    'Buat slogan unik untuk warung kopi khayalanmu sendiri dalam 10 detik!',
  ],
};

export const TABOO_POOL = [
  { target: 'RENDANG', forbidden: ['Padang', 'Sapi', 'Santan'] },
  { target: 'SKRIPSI', forbidden: ['Dosen', 'Kuliah', 'Revisi'] },
  { target: 'BALI', forbidden: ['Pantai', 'Pulau', 'Kuta'] },
  { target: 'INDOMIE', forbidden: ['Mie', 'Instan', 'Goreng'] },
  { target: 'ANGKLUNG', forbidden: ['Bambu', 'Musik', 'Bandung'] },
  { target: 'GOJEK / OJOL', forbidden: ['Motor', 'Hijau', 'Driver'] },
  { target: 'ANGKRINGAN', forbidden: ['Jogja', 'Gerobak', 'Nasi'] },
  { target: 'KARAOKE', forbidden: ['Nyanyi', 'Lagu', 'Mikrofon'] },
  { target: 'MUDIK', forbidden: ['Lebaran', 'Pulang', 'Kampung'] },
  { target: 'SEBLAK', forbidden: ['Pedas', 'Kerupuk', 'Bandung'] },
  { target: 'WAYANG', forbidden: ['Dalang', 'Jawa', 'Kulit'] },
  { target: 'KOMODO', forbidden: ['Kadal', 'NTT', 'Pulau'] },
  { target: 'MARTABAK', forbidden: ['Manis', 'Telur', 'Cokelat'] },
  { target: 'HUJAN', forbidden: ['Air', 'Payung', 'Basah'] },
  { target: 'KOSAN', forbidden: ['Kamar', 'Ibu', 'Sewa'] },
  { target: 'BAKSO', forbidden: ['Bulat', 'Kuah', 'Daging'] },
  { target: 'PEMPEK', forbidden: ['Palembang', 'Ikan', 'Cuko'] },
  { target: 'NASI GORENG', forbidden: ['Nasi', 'Wajan', 'Kecap'] },
  { target: 'MALIOBORO', forbidden: ['Jogja', 'Jalan', 'Belanja'] },
  { target: 'BUBUR AYAM', forbidden: ['Aduk', 'Pagi', 'Kerupuk'] },
  { target: 'ES TEH MANIS', forbidden: ['Es', 'Teh', 'Gula'] },
  { target: 'BECAK', forbidden: ['Roda', 'Kayuh', 'Jogja'] },
  { target: 'PASAR MALAM', forbidden: ['Bianglala', 'Malam', 'Mainan'] },
  { target: 'KUCING OREN', forbidden: ['Kucing', 'Oren', 'Barbar'] },
  { target: 'WARUNG KOPI', forbidden: ['Kopi', 'Nongkrong', 'Minum'] },
  { target: 'GAMELAN', forbidden: ['Jawa', 'Musik', 'Gong'] },
  { target: 'DURIAN', forbidden: ['Duri', 'Bau', 'Buah'] },
  { target: 'BOROBUDUR', forbidden: ['Candi', 'Magelang', 'Stupa'] },
  { target: 'SANDAL JEPIT', forbidden: ['Kaki', 'Sandal', 'Putus'] },
  { target: 'GUDEG', forbidden: ['Nangka', 'Manis', 'Jogja'] },
  { target: 'KRL COMMUTER', forbidden: ['Kereta', 'Stasiun', 'Jakarta'] },
];

export const RANKING_POOL = [
  {
    prompt: 'Urutkan Jajanan Malam Paling Wajib Dibeli (#1 Terbaik → #4)',
    items: ['Martabak Manis Keju', 'Nasi Goreng Gila', 'Sate Taichan', 'Bakso Urat Kuah Pedas'],
  },
  {
    prompt: 'Urutkan Alasan Paling Klasik Saat Telat Nongkrong (#1 Paling Sering)',
    items: ['"Lagi di jalan nih (OTW)"', 'Ketiduran habis magrib', 'Cari parkir muter-muter', 'Hujan deras banget bro'],
  },
  {
    prompt: 'Urutkan Minuman Tongkrongan Paling Bikin Betah (#1 Favorit)',
    items: ['Es Kopi Susu Gula Aren', 'Es Teh Manis Jumbo', 'Wedang Jahe Hangat', 'Matcha Latte Dingin'],
  },
  {
    prompt: 'Urutkan Destinasi Liburan Impian Bareng Bestie (#1 Paling Pengen)',
    items: ['Keliling Jogja & Malioboro', 'Healing di Ubud Bali', 'Kulineran di Bandung', 'Snorkeling Raja Ampat'],
  },
  {
    prompt: 'Urutkan Topping Indomie Paling Surga (#1 Wajib Ada)',
    items: ['Telur Setengah Matang', 'Kornet & Keju Parut', 'Sawinya Banyak + Cabai Rawit', 'Bakso & Sosis Goreng'],
  },
  {
    prompt: 'Urutkan Momen Paling Deg-Degan Anak Kuliah/Sekolah (#1 Paling Keringat Dingin)',
    items: ['Ditunjuk dosen pas lagi bengong', 'Deadline tugas jam 23:59 jam 23:55 baru upload', 'Wi-Fi mati pas presentasi online', 'Lupa bawa charger pas baterai 4%'],
  },
  {
    prompt: 'Urutkan Aktivitas Malam Minggu Paling Asik (#1 Pilihanmu)',
    items: ['Mabar Party Game di Voice Room', 'Nongkrong Angkringan + Deep Talk', 'Maraton Anime/Film Sampai Subuh', 'Karaoke Lagu Nostalgia Bareng'],
  },
  {
    prompt: 'Urutkan Gorengan Paling Cepat Habis di Piring (#1 Langsung Ludes)',
    items: ['Tempe Mendoan Hangat', 'Bakwan Sayur Crispy', 'Tahu Isi Pedas', 'Pisang Goreng Keju'],
  },
  {
    prompt: 'Urutkan Lagu Wajib Saat Roadtrip Lintas Kota (#1 Paling Seru)',
    items: ['Pop Indo 2000-an Nostalgia', 'Indie Senja Santai', 'Dangdut Koplo Auto Goyang', 'OST Anime Semangat'],
  },
  {
    prompt: 'Urutkan Tipe Teman di Grup Chat (#1 Paling Relate)',
    items: ['Si Paling Fast Response 0,5 Detik', 'Si Paling Kirim Stiker Meme Doang', 'Si Paling Muncul Pas Diajak Makan', 'Si Paling "Gaskeun!" Tapi Batal'],
  },
];

export const EMOJI_POOL = [
  { emoji: '🌈 🏫 🚲', options: ['Laskar Pelangi', 'Ada Apa Dengan Cinta', 'Dilan 1990', 'Pengabdi Setan'], ans: 0 },
  { emoji: '🍗 🌶️ 🔨', options: ['Soto Betawi', 'Ayam Geprek', 'Sate Padang', 'Rawon'], ans: 1 },
  { emoji: '☕ 🌅 🎸', options: ['Anak Senja', 'Nugas Skripsi', 'Mudik Lebaran', 'Nonton Bola'], ans: 0 },
  { emoji: '🌋 🐉 🏝️', options: ['Pulau Komodo', 'Danau Toba', 'Raja Ampat', 'Kawah Ijen'], ans: 0 },
  { emoji: '🍚 🐈 🌙', options: ['Nasi Padang', 'Nasi Kucing', 'Nasi Liwet', 'Nasi Kuning'], ans: 1 },
  { emoji: '🛵 🟢 🍔', options: ['Kurir Paket', 'Pesan Ojol', 'Balap Motor', 'Becak Wisata'], ans: 1 },
  { emoji: '🍜 🥚 🌧️', options: ['Indomie Hujan-Hujan', 'Bakso Bakar', 'Soto Lamongan', 'Seblak Jeletot'], ans: 0 },
  { emoji: '👻 🔔 🏠', options: ['KKN di Desa Penari', 'Pengabdi Setan', 'Danur', 'Sewu Dino'], ans: 1 },
  { emoji: '🥥 🧊 🏖️', options: ['Es Cendol', 'Es Kelapa Muda', 'Es Doger', 'Wedang Ronde'], ans: 1 },
  { emoji: '🎤 🎶 😭', options: ['Karaoke Lagu Galau', 'Konser Rock', 'Lomba Pidato', 'Podcast Horor'], ans: 0 },
  { emoji: '🎓 📄 ☕', options: ['Wisuda Cepat', 'Begadang Skripsi', 'Interview Kerja', 'Rapat OSIS'], ans: 1 },
  { emoji: '🍡 🥜 🌶️', options: ['Cilok Bumbu Kacang', 'Sate Taichan', 'Siomay Ikan', 'Batagor'], ans: 0 },
  { emoji: '🚂 🧳 🏡', options: ['Liburan ke Mall', 'Mudik Lebaran', 'Kemah Pramuka', 'Pindah Kantor'], ans: 1 },
  { emoji: '🎭 💡 🪘', options: ['Tari Kecak', 'Wayang Kulit', 'Reog Ponorogo', 'Barongsai'], ans: 1 },
  { emoji: '🥞 🍫 🧀', options: ['Kue Cubit', 'Martabak Manis', 'Pukis', 'Leker'], ans: 1 },
  { emoji: '🔥 🗣️ 💬', options: ['Debat Receh', 'Curhat Santai', 'Nugas Bareng', 'Quiz Nusantara'], ans: 0 },
  { emoji: '🚌 🎺 🎶', options: ['Klakson Telolet', 'Kereta Api', 'Konser Jazz', 'Angkot Balap'], ans: 0 },
  { emoji: '🍢 🥜 🔥', options: ['Sate Ayam', 'Bakso Urat', 'Rendang', 'Rawon'], ans: 0 },
  { emoji: '🏖️ 🌅 🏄', options: ['Pantai Bali', 'Gunung Bromo', 'Danau Toba', 'Candi Prambanan'], ans: 0 },
  { emoji: '🍲 🖤 🥩', options: ['Soto Betawi', 'Rawon Jawa Timur', 'Coto Makassar', 'Sop Buntut'], ans: 1 },
  { emoji: '🛵 🌧️ 🧥', options: ['Ngebut di Tol', 'Jas Hujan di Jalan', 'Lomba Lari', 'Sepeda Santai'], ans: 1 },
  { emoji: '🧃 🍓 🧊', options: ['Es Buah Segar', 'Wedang Jahe', 'Kopi Tubruk', 'Bajigur'], ans: 0 },
  { emoji: '📱 🔋 🪫', options: ['HP Lowbat Panik', 'Beli HP Baru', 'Main Game Lancar', 'Foto Selfie'], ans: 0 },
  { emoji: '🎸 🌙 ☕', options: ['Akustikan Malam', 'Lomba Masak', 'Olahraga Pagi', 'Kuliah Subuh'], ans: 0 },
  { emoji: '🥟 🌶️ 🍲', options: ['Seblak Pedas', 'Bubur Kacang', 'Lontong Sayur', 'Nasi Kuning'], ans: 0 },
  { emoji: '🚲 🌳 ☀️', options: ['Car Free Day', 'Lembur Kantor', 'Ujian Akhir', 'Macet Total'], ans: 0 },
  { emoji: '🏠 🔑 🎒', options: ['Anak Kos', 'Pilot Pesawat', 'Chef Hotel', 'Nelayan'], ans: 0 },
  { emoji: '🎧 📚 🍅', options: ['Belajar Pomodoro', 'Nonton Bioskop', 'Masak Sup', 'Main Bola'], ans: 0 },
  { emoji: '🐊 🦈 🏙️', options: ['Kota Surabaya', 'Kota Bandung', 'Kota Medan', 'Kota Solo'], ans: 0 },
  { emoji: '🐟 🥣 🍋', options: ['Pempek Cuko', 'Gudeg Jogja', 'Bakpia Pathok', 'Bika Ambon'], ans: 0 },
  { emoji: '🐒 🌲 🌴', options: ['Hutan Kalimantan', 'Gedung Pencakar', 'Pasar Swalayan', 'Stasiun Kereta'], ans: 0 },
];

export const WYR_POOL = [
  { a: 'Bubur ayam DIADUK rata sampai mirip sup', b: 'Bubur ayam TIDAK DIADUK rapi sampai suapan akhir', pctA: 42 },
  { a: 'Gratis Indomie seumur hidup tapi nggak boleh pakai telur', b: 'Gratis Es Kopi Susu seumur hidup tapi selalu tanpa gula', pctA: 58 },
  { a: 'Tinggal di Jogja dengan internet 5 Mbps', b: 'Tinggal di Jakarta macet tapi internet 10 Gbps', pctA: 63 },
  { a: 'Bisa teleportasi ke semua kota di Indonesia', b: 'Bisa fasih semua 700+ bahasa daerah di Nusantara', pctA: 71 },
  { a: 'Makan Nasi Padang pakai tangan tapi tanpa kerupuk', b: 'Makan Nasi Padang pakai sendok garpu tapi porsi double', pctA: 66 },
  { a: 'Selalu dapat tempat duduk di KRL/TransJakarta tiap hari', b: 'Nggak pernah kena lampu merah di jalan seumur hidup', pctA: 48 },
  { a: 'Bisa rewind 10 detik terakhir kapan saja', b: 'Bisa pause waktu selama 5 menit sekali sehari', pctA: 54 },
  { a: 'Punya bestie yang rumahnya cuma 5 langkah tapi selalu telat', b: 'Punya bestie LDR beda pulau tapi selalu fast response 24/7', pctA: 45 },
  { a: 'Hujan sore tiap hari jam 5 tapi adem terus', b: 'Cerah terus sepanjang tahun tapi suhu selalu 34°C', pctA: 74 },
  { a: 'Jago nyanyi suara merdu banget pas karaoke', b: 'Jago main semua alat musik tapi nggak bisa nyanyi', pctA: 51 },
  { a: 'Nggak boleh makan pedas selama 1 tahun', b: 'Nggak boleh minum es/dingin selama 1 tahun', pctA: 37 },
  { a: 'Liburan gratis ke 5 negara tapi sendirian', b: 'Roadtrip keliling Jawa-Bali naik mobil bareng 4 bestie', pctA: 39 },
  { a: 'Semua tugas/kerjaan beres otomatis tapi dilarang main game seminggu', b: 'Bebas main game sepuasnya tapi tugas tetap dikerjakan manual', pctA: 61 },
  { a: 'Bisa ngobrol sama semua kucing oren di jalan', b: 'Bisa tahu persis menu makanan terenak di setiap warung', pctA: 68 },
  { a: 'Masuk kerja/kuliah jam 10 pagi tapi pulang jam 7 malam', b: 'Masuk jam 7 pagi tapi jam 2 siang sudah bebas', pctA: 53 },
  { a: 'Punya kuota internet unlimited super kencang seumur hidup', b: 'Gratis ongkir & diskon 50% pesan makanan seumur hidup', pctA: 49 },
  { a: 'Nongkrong di kafe estetik AC dingin', b: 'Nongkrong lesehan di angkringan pinggir jalan malam hari', pctA: 44 },
  { a: 'Bisa tidur nyenyak otomatis dalam 10 detik kapan saja', b: 'Nggak pernah merasa ngantuk walau cuma tidur 4 jam', pctA: 56 },
  { a: 'Liburan ke gunung adem berkabut', b: 'Liburan ke pantai pasir putih sunset cerah', pctA: 52 },
  { a: 'Selalu menang saat main game party bareng teman', b: 'Selalu dapat kejutan traktiran makanan enak tiap minggu', pctA: 41 },
  { a: 'Bisa baca pikiran orang pas mereka bilang "terserah"', b: 'Bisa langsung tahu rute jalan yang 100% bebas macet', pctA: 62 },
  { a: 'Punya kucing oren super kalem & penurut', b: 'Punya burung beo yang jago balas chat dan bikin pantun', pctA: 57 },
  { a: 'Makan gorengan hangat tapi nggak pernah bikin serik tenggorokan', b: 'Minum es kopi susu 3 gelas sehari tapi tetap bisa tidur nyenyak', pctA: 59 },
  { a: 'Bisa nostalgia 1 hari ke masa SD tanpa PR', b: 'Bisa intip 1 hari kehidupanmu 10 tahun ke depan', pctA: 64 },
  { a: 'Jago masak semua masakan Nusantara seenak restoran bintang 5', b: 'Jago bikin gambar & animasi viral sekelas studio ternama', pctA: 55 },
];

export const SONG_POOL: { title: string; notes: [number, number][]; options: string[] }[] = [
  {
    title: 'Cicak-Cicak di Dinding',
    notes: [[392, 1], [329.6, 1], [392, 1], [329.6, 1], [329.6, 1], [349.2, 1], [392, 2]],
    options: ['Cicak-Cicak di Dinding', 'Naik Delman', 'Ampar-Ampar Pisang', 'Rasa Sayange'],
  },
  {
    title: 'Gundul-Gundul Pacul',
    notes: [[261.6, 1], [329.6, 1], [261.6, 1], [329.6, 1], [349.2, 1], [392, 1], [392, 2]],
    options: ['Yamko Rambe Yamko', 'Gundul-Gundul Pacul', 'Soleram', 'Apuse'],
  },
  {
    title: 'Bintang Kecil (Synth)',
    notes: [[261.6, 1], [261.6, 1], [392, 1], [392, 1], [440, 1], [440, 1], [392, 2]],
    options: ['Pelangi', 'Bintang Kecil (Synth)', 'Burung Kakatua', 'Balonku'],
  },
  {
    title: 'Naik-Naik ke Puncak Gunung',
    notes: [[261.6, 0.8], [329.6, 0.8], [392, 1], [392, 0.8], [440, 0.8], [392, 1.2], [329.6, 1.2]],
    options: ['Naik-Naik ke Puncak Gunung', 'Kebunku', 'Ampar-Ampar Pisang', 'Ibu Kita Kartini'],
  },
  {
    title: 'Burung Kakatua',
    notes: [[392, 1], [329.6, 1], [261.6, 1.5], [293.7, 0.8], [329.6, 1], [349.2, 1], [329.6, 1.5]],
    options: ['Rasa Sayange', 'Burung Kakatua', 'Cicak-Cicak di Dinding', 'Soleram'],
  },
  {
    title: 'Balonku Ada Lima',
    notes: [[329.6, 0.8], [349.2, 0.8], [392, 1], [523.3, 1], [392, 0.8], [329.6, 0.8], [392, 1.4]],
    options: ['Balonku Ada Lima', 'Bintang Kecil', 'Naik Delman', 'Lihat Kebunku'],
  },
  {
    title: 'Rasa Sayange',
    notes: [[392, 0.8], [440, 0.8], [493.9, 1], [523.3, 1], [493.9, 0.8], [440, 0.8], [392, 1.5]],
    options: ['Rasa Sayange', 'Apuse', 'Gundul-Gundul Pacul', 'Yamko Rambe Yamko'],
  },
  {
    title: 'Ampar-Ampar Pisang',
    notes: [[329.6, 0.7], [392, 0.7], [392, 0.7], [440, 0.9], [392, 0.7], [349.2, 0.7], [329.6, 1.4]],
    options: ['Soleram', 'Ampar-Ampar Pisang', 'Burung Kakatua', 'Cicak di Dinding'],
  },
];

export const REBUS_POOL = [
  { visual: '🦵 + 🖐️', hint: 'Pedagang pinggir jalan yang legendaris', answer: 'KAKI LIMA' },
  { visual: '🌙 + 🍯', hint: 'Liburan pasangan baru menikah', answer: 'BULAN MADU' },
  { visual: '🏠 + 🍽️', hint: 'Tempat favorit makan nasi padang', answer: 'RUMAH MAKAN' },
  { visual: '🍉 + 👁️', hint: 'Ungkapan untuk orang kesayangan (Buah ...)', answer: 'BUAH MATA' },
  { visual: '☀️ + 🌺', hint: 'Bunga kuning besar yang menghadap cahaya', answer: 'BUNGA MATAHARI' },
  { visual: '✋ + 📏', hint: 'Orang yang suka mengambil barang orang lain', answer: 'PANJANG TANGAN' },
  { visual: '🔥 + ❤️', hint: 'Perasaan kesal atau iri yang membara', answer: 'PANAS HATI' },
  { visual: '🧊 + 🍵', hint: 'Minuman wajib sejuta umat di warung', answer: 'ES TEH' },
  { visual: '🐈 + 🍚', hint: 'Menu ikonik angkringan Jogja porsi mungil', answer: 'NASI KUCING' },
  { visual: '☁️ + 🛌', hint: 'Tidur di siang hari', answer: 'TIDUR SIANG' },
  { visual: '🔑 + ⭐', hint: 'Sesuatu yang penting banget jadi penentu', answer: 'KUNCI UTAMA' },
  { visual: '🌧️ + 💨', hint: 'Cuaca ekstrem saat musim penghujan', answer: 'HUJAN ANGIN' },
  { visual: '📖 + 🪱', hint: 'Julukan buat orang yang hobi berat membaca', answer: 'KUTU BUKU' },
  { visual: '🪨 + 🧊', hint: 'Pendingin minuman yang bisa mencair', answer: 'ES BATU' },
  { visual: '🥥 + 👶', hint: 'Minuman segar langsung dari batok hijau', answer: 'KELAPA MUDA' },
  { visual: '🦶 + 🏔️', hint: 'Bagian paling bawah dari sebuah gunung', answer: 'KAKI GUNUNG' },
  { visual: '👁️ + ☀️', hint: 'Bintang pusat tata surya kita', answer: 'MATAHARI' },
  { visual: '🍎 + 🤚', hint: 'Oleh-oleh yang dibawa pulang dari perjalanan', answer: 'BUAH TANGAN' },
  { visual: '❤️ + 🪨', hint: 'Orang yang keras kepala tidak mudah luluh', answer: 'HATI BATU' },
  { visual: '🗣️ + 🍬', hint: 'Ucapan penuh rayuan atau pujian lembut', answer: 'MULUT MANIS' },
  { visual: '🌧️ + 💰', hint: 'Rezeki tak terduga turun melimpah', answer: 'HUJAN UANG' },
  { visual: '🐟 + 🔥', hint: 'Menu seafood favorit di pinggir pantai', answer: 'IKAN BAKAR' },
  { visual: '🍚 + 🟡', hint: 'Hidangan syukuran berbentuk kerucut wangi kunyit', answer: 'NASI KUNING' },
  { visual: '🐔 + 🔨', hint: 'Menu pedas populer di kalangan mahasiswa', answer: 'AYAM GEPREK' },
  { visual: '🌙 + ⭐', hint: 'Pemandangan indah di langit malam cerah', answer: 'BULAN BINTANG' },
];

export const STORY_STARTERS_POOL = [
  'Tepat pukul 23:00 di angkringan pojok Malioboro, tiba-tiba seekor kucing oranye memakai kacamata hitam melompat ke atas meja.',
  'Saat kami baru mau buka bungkus Indomie di kosan, lampu tiba-tiba padam dan terdengar suara musik angklung dari atap.',
  'Di dalam KRL terakhir menuju Bogor, seorang penumpang misterius menitipkan kotak martabak yang ternyata bersinar keemasan.',
  'Waktu lagi asik mabar di warung kopi Bandung, barista-nya tiba-tiba membisikkan sebuah kode rahasia di balik struk belanja.',
  'Di dermaga Pantai Losari saat senja, kami menemukan botol kaca berisi peta menuju gerobak cilok paling legendaris di Nusantara.',
  'Pagi-pagi sebelum kelas jam 7, motor ojol yang kupesan ternyata dikendarai oleh karakter dari game yang semalam kumainkan!',
  'Saat sedang karaokean bareng bestie, mikrofonnya mendadak bisa memindahkan kami ke panggung konser tahun 2005.',
  'Di tengah pasar malam desa, penjaga permainan kelereng menantang kami bertaruh demi sebuah kunci tua berukir batik.',
];

export const DEBAT_POOL = [
  'Nasi Padang HARUS dimakan pakai tangan, sendok adalah pengkhianatan.',
  'Kucing oranye seharusnya diangkat jadi maskot resmi perumahan Indonesia.',
  'Chat "P" doang tanpa salam wajib dikenakan denda traktir es teh.',
  'Bubur ayam yang diaduk jauh lebih merata kenikmatannya dibanding yang dipisah.',
  'Indomie goreng double tanpa nasi lebih mulia daripada Indomie single pakai nasi.',
  'Bilang "OTW" padahal baru mau mandi adalah hak asasi tongkrongan Indonesia.',
  'Es Teh Manis warteg lebih nikmat daripada minuman kafe harga Rp 45.000.',
  'Martabak manis paling benar disebut "Terang Bulan", bukan Martabak!',
  'Nongkrong malam jam 9 sampai jam 1 pagi lebih produktif ide-idenya dibanding rapat jam 8 pagi.',
  'Pisang goreng paling enak dimakan polos hangat, bukan dikasih keju segunung.',
  'Lagu galau 2000-an Indonesia jauh lebih nampol daripada lagu pop zaman sekarang.',
  'Nonton film horor rame-rame di rumah lebih seru daripada sendirian di bioskop.',
];

export const HOT_SEAT_POOL = [
  'Sebutkan 3 hal yang bikin mood-mu langsung naik dalam 5 detik!',
  'Kalau dapat Rp 10 juta hari ini dan harus habis sebelum tengah malam, beli apa?',
  'Apa kebiasaan paling aneh yang cuma teman dekatmu yang tahu?',
  'Film atau anime apa yang bikin kamu teriak atau merinding paling parah?',
  'Kalau jadi wali kota sehari, aturan lucu apa yang pertama kamu buat?',
  'Makanan apa yang sanggup kamu makan 3 hari berturut-turut tanpa bosan?',
  'Aplikasi apa yang paling sering kamu buka padahal nggak ada notifikasi?',
  'Kalau bisa punya 1 superpower receh (bukan terbang/hilang), mau kekuatan apa?',
  'Siapa karakter fiksi yang kepribadiannya paling mirip sama kamu?',
  'Apa pesan terakhir yang paling bikin kamu senyum-senyum sendiri minggu ini?',
  'Kalau harus tinggal di satu pulau terpencil dan cuma boleh bawa 2 makanan Indonesia, pilih apa?',
  'Hal paling impulsif yang pernah kamu beli di e-commerce apa?',
  'Lebih pilih jadi orang yang selalu on-time tapi teman telat, atau sama-sama ngaret?',
  'Lagu pertama apa yang wajib kamu nyanyikan kalau dikasih mic karaoke?',
  'Apa skill random yang diam-diam pengen banget kamu kuasai tahun ini?',
];

export interface RealSoundQuizItem {
  id: string;
  src: string;
  category: 'Hewan' | 'Alam' | 'Kota & Transportasi' | 'Sehari-hari';
  answer: string;
  options: string[];
}

export const REAL_SFX_POOL: RealSoundQuizItem[] = [
  {
    id: 'kucing',
    src: '/audio/tebak-suara/kucing.wav',
    category: 'Hewan',
    answer: 'Kucing Meong',
    options: ['Kucing Meong', 'Anjing Menggonggong', 'Burung Kakatua', 'Kodok Sawah'],
  },
  {
    id: 'ayam-jago',
    src: '/audio/tebak-suara/ayam-jago.wav',
    category: 'Hewan',
    answer: 'Ayam Jago Berkokok',
    options: ['Ayam Jago Berkokok', 'Burung Gagak', 'Bebek di Sawah', 'Kambing'],
  },
  {
    id: 'anjing',
    src: '/audio/tebak-suara/anjing.wav',
    category: 'Hewan',
    answer: 'Anjing Menggonggong',
    options: ['Anjing Menggonggong', 'Kucing Marah', 'Singa Mengaum', 'Serigala'],
  },
  {
    id: 'kodok',
    src: '/audio/tebak-suara/kodok.wav',
    category: 'Hewan',
    answer: 'Kodok Sawah',
    options: ['Kodok Sawah', 'Jangkrik Malam', 'Burung Hantu', 'Bebek'],
  },
  {
    id: 'jangkrik',
    src: '/audio/tebak-suara/jangkrik.wav',
    category: 'Alam',
    answer: 'Jangkrik Malam Desa',
    options: ['Jangkrik Malam Desa', 'Hujan Gerimis', 'Burung Pagi', 'Kodok Sawah'],
  },
  {
    id: 'hujan',
    src: '/audio/tebak-suara/hujan.wav',
    category: 'Alam',
    answer: 'Hujan Deras',
    options: ['Hujan Deras', 'Ombak Pantai', 'Api Unggun', 'Air Mengalir'],
  },
  {
    id: 'petir',
    src: '/audio/tebak-suara/petir.wav',
    category: 'Alam',
    answer: 'Petir & Guntur',
    options: ['Petir & Guntur', 'Kembang Api', 'Pintu Dibanting', 'Kereta Api'],
  },
  {
    id: 'ombak-pantai',
    src: '/audio/tebak-suara/ombak-pantai.wav',
    category: 'Alam',
    answer: 'Ombak Pantai',
    options: ['Ombak Pantai', 'Hujan Deras', 'Angin Kencang', 'Air Terjun'],
  },
  {
    id: 'api-unggun',
    src: '/audio/tebak-suara/api-unggun.wav',
    category: 'Alam',
    answer: 'Api Unggun Kemah',
    options: ['Api Unggun Kemah', 'Goreng Kerupuk', 'Hujan Gerimis', 'Langkah di Daun'],
  },
  {
    id: 'ketuk-pintu',
    src: '/audio/tebak-suara/ketuk-pintu.wav',
    category: 'Sehari-hari',
    answer: 'Ketukan Pintu Kayu',
    options: ['Ketukan Pintu Kayu', 'Langkah Kaki', 'Kentongan Ronda', 'Palunya Tukang'],
  },
  {
    id: 'alarm-pagi',
    src: '/audio/tebak-suara/alarm-pagi.wav',
    category: 'Sehari-hari',
    answer: 'Alarm Bangun Pagi',
    options: ['Alarm Bangun Pagi', 'Bel Rumah', 'Sirine Ambulans', 'Klakson Mobil'],
  },
  {
    id: 'klakson-mobil',
    src: '/audio/tebak-suara/klakson-mobil.wav',
    category: 'Kota & Transportasi',
    answer: 'Klakson Mobil',
    options: ['Klakson Mobil', 'Sirine Polisi', 'Bel Kereta', 'Alarm Pagi'],
  },
  {
    id: 'kereta-api',
    src: '/audio/tebak-suara/kereta-api.wav',
    category: 'Kota & Transportasi',
    answer: 'Kereta Api Melintas',
    options: ['Kereta Api Melintas', 'Pesawat Lepas Landas', 'Petir & Guntur', 'Truk Besar'],
  },
  {
    id: 'sirine',
    src: '/audio/tebak-suara/sirine.wav',
    category: 'Kota & Transportasi',
    answer: 'Sirine Ambulans / Damkar',
    options: ['Sirine Ambulans / Damkar', 'Klakson Mobil', 'Alarm Kebakaran', 'Peluit Wasit'],
  },
  {
    id: 'tepuk-tangan',
    src: '/audio/tebak-suara/tepuk-tangan.wav',
    category: 'Sehari-hari',
    answer: 'Tepuk Tangan Ramai',
    options: ['Tepuk Tangan Ramai', 'Hujan Deras', 'Api Unggun', 'Langkah Kaki'],
  },
  {
    id: 'tertawa',
    src: '/audio/tebak-suara/tertawa.wav',
    category: 'Sehari-hari',
    answer: 'Suara Orang Tertawa',
    options: ['Suara Orang Tertawa', 'Tepuk Tangan', 'Anak Menangis', 'Sorak Penonton'],
  },
  {
    id: 'tuang-air',
    src: '/audio/tebak-suara/tuang-air.wav',
    category: 'Sehari-hari',
    answer: 'Menuang Air ke Gelas',
    options: ['Menuang Air ke Gelas', 'Ombak Pantai', 'Hujan Gerimis', 'Kopi Mendidih'],
  },
  {
    id: 'kaca-pecah',
    src: '/audio/tebak-suara/kaca-pecah.wav',
    category: 'Sehari-hari',
    answer: 'Kaca / Gelas Pecah',
    options: ['Kaca / Gelas Pecah', 'Kembang Api', 'Pintu Dibanting', 'Koin Jatuh'],
  },
  {
    id: 'keyboard',
    src: '/audio/tebak-suara/keyboard.wav',
    category: 'Sehari-hari',
    answer: 'Mengetik Keyboard',
    options: ['Mengetik Keyboard', 'Ketukan Pintu', 'Jam Dinding', 'Hujan di Atap'],
  },
  {
    id: 'kembang-api',
    src: '/audio/tebak-suara/kembang-api.wav',
    category: 'Kota & Transportasi',
    answer: 'Kembang Api Tahun Baru',
    options: ['Kembang Api Tahun Baru', 'Petir & Guntur', 'Kaca Pecah', 'Tepuk Tangan'],
  },
];

export const SFX_POOL = REAL_SFX_POOL;

export const SI_PALING_POOL = [
  'Si Paling Bilang "OTW" Padahal Baru Cari Handuk',
  'Si Paling Hafal Tempat Kopi & Angkringan Enak',
  'Si Paling Suka Begadang Nonton Anime / Main Game',
  'Si Paling Jadi Kamus Meme di Tongkrongan',
  'Si Paling Fast Response 0,1 Detik di Grup Chat',
  'Si Paling "Gaskeun!" Tapi Pas Hari-H Hilang',
  'Si Paling Jago Nyanyi Nada Tinggi Pas Karaoke',
  'Si Paling Nggak Bisa Makan Kalau Nggak Ada Kerupuk',
  'Si Paling Suka Belanja Barang Lucu di E-Commerce',
  'Si Paling Jadi Tempat Curhat Jam 2 Pagi',
  'Si Paling Sering Salah Masuk Jalan Walau Pakai Maps',
  'Si Paling Cepat Panik Kalau Baterai HP di Bawah 20%',
  'Si Paling Kolektor Stiker WhatsApp Absurd',
  'Si Paling Bisa Tidur di Mana Aja dan Kapan Aja',
];

export const MISSIONS_POOL = [
  'Selipkan kata "bakwan" secara natural minimal 2 kali saat mengobrol!',
  'Tanyakan cuaca di kota temanmu seolah-olah kamu penyiar BMKG resmi.',
  'Gunakan satu peribahasa Indonesia di tengah obrolan tanpa bikin orang curiga.',
  'Puji selera musik seseorang sambil membandingkannya dengan makanan Nusantara.',
  'Akhiri 2 kalimat berturut-turut dengan kata "...begitulah adanya."',
  'Pura-pura baru sadar kalau hari ini mirip adegan film favoritmu dan ceritakan singkat.',
  'Sebut nama 3 kota di Indonesia secara natural dalam 1 menit obrolan.',
  'Ajak semua orang setuju bahwa es teh manis adalah minuman terbaik di bumi.',
  'Gunakan kata "estetik" dan "mantap jiwa" dalam satu kalimat yang sama.',
  'Tanyakan pendapat teman tentang bubur diaduk vs tidak diaduk secara tiba-tiba!',
  'Ucapkan "Wah plot twist banget sih!" setelah siapapun selesai berbicara.',
  'Sebutkan jam sekarang sambil menambahkan "waktu Indonesia bagian tongkrongan".',
];

export const DEEP_TALK_POOL: Record<'Hangat' | 'Nostalgia' | 'Refleksi', string[]> = {
  Hangat: [
    'Hal kecil apa minggu ini yang diam-diam bikin kamu bersyukur?',
    'Siapa orang yang selalu kamu hubungi pertama kali saat dapat kabar baik?',
    'Definisi "rumah" menurutmu sekarang itu tempat, orang, atau perasaan?',
    'Kebaikan sederhana dari orang asing apa yang masih kamu ingat sampai hari ini?',
    'Kapan terakhir kali kamu ketawa lepas sampai lupa semua beban?',
    'Hal apa yang selalu bikin kamu merasa dihargai oleh teman-temanmu?',
    'Kalau bisa traktir satu orang paling berjasa di hidupmu malam ini, siapa dia?',
    'Momen nongkrong paling hangat sepanjang hidupmu terjadi di mana?',
  ],
  Nostalgia: [
    'Kenangan masa sekolah atau kuliah mana yang paling pengen kamu ulang sehari aja?',
    'Jajanan masa kecil apa yang rasanya langsung bikin kamu teringat kampung halaman?',
    'Game atau tontonan masa kecil apa yang dulu paling sering bikin lupa waktu?',
    'Lagu lama apa yang tiap diputar langsung membawamu kembali ke satu momen spesial?',
    'Cita-cita masa kecilmu dulu apa, dan menurutmu versi kecilmu bakal bangga nggak sekarang?',
    'Teman masa kecil mana yang paling sering terlintas di pikiranmu kalau lagi santai?',
    'Mainan tradisional atau permainan sore apa yang paling kamu rindukan?',
    'Aroma apa (hujan, tanah basah, masakan rumah) yang langsung memicu nostalgia kuat?',
  ],
  Refleksi: [
    'Pelajaran hidup terbesar apa yang baru kamu pahami di usia sekarang?',
    'Kalau bisa kirim pesan suara 1 menit ke dirimu 3 tahun lalu, kamu bakal bilang apa?',
    'Mimpi sederhana apa yang ingin banget kamu wujudkan tahun depan?',
    'Kebiasaan baik apa yang paling mengubah kualitas harimu belakangan ini?',
    'Ketakutan apa yang dulu terasa besar banget, tapi ternyata berhasil kamu lewati?',
    'Apa satu hal tentang dirimu yang dulu kamu ragukan, tapi sekarang justru kamu syukuri?',
    'Kalau punya waktu luang 1 bulan penuh tanpa beban finansial, kamu mau ngapain?',
    'Seperti apa versi hidup "tenang dan cukup" menurut kamu pribadi?',
  ],
};

export const KARAOKE_POOL = [
  {
    title: 'Rasa Sayange (Maluku — Domain Publik)',
    lines: [
      'Rasa sayange, rasa sayang-sayange…',
      'Lihat nona dari jauh, rasa sayang-sayange!',
      'Di sana gunung di sini gunung, tengah-tengah bunga melati…',
      'Di sana bingung di sini bingung, dua-dua teman sejati!',
    ],
  },
  {
    title: 'Ampar-Ampar Pisang (Kalimantan Selatan — Domain Publik)',
    lines: [
      'Ampar-ampar pisang, pisangku belum masak…',
      'Masak sabigi dihurung bari-bari…',
      'Mangga lepak mangga lepok, patah kayu bengkok…',
      'Bengkok dimakan api, apinya canculupan!',
    ],
  },
  {
    title: 'Gundul-Gundul Pacul (Jawa Tengah — Domain Publik)',
    lines: [
      'Gundul-gundul pacul-cul, gembelengan…',
      'Nyunggi-nyunggi wakul-kul, gembelengan…',
      'Wakul ngglimpang segane dadi sak latar…',
      'Wakul ngglimpang segane dadi sak latar!',
    ],
  },
  {
    title: 'Yamko Rambe Yamko (Papua — Domain Publik)',
    lines: [
      'Hee yamko rambe yamko, aronawa kombe…',
      'Hee yamko rambe yamko, aronawa kombe…',
      'Teemi nokibe kubano ko bombe ko…',
      'Yuma no bungo awe ade!',
    ],
  },
  {
    title: 'Burung Kakatua (Maluku — Domain Publik)',
    lines: [
      'Burung kakatua, hinggap di jendela…',
      'Nenek sudah tua, giginya tinggal dua…',
      'Trek-dung, trek-dung, trek-dung tra-la-la…',
      'Burung kakatua!',
    ],
  },
];

export const DAERAH_POOL = [
  {
    answer: 'Makassar',
    clues: ['Kuliner legendarisnya Coto dan Pisang Epe', 'Punya Pantai Losari yang terkenal saat senja', 'Ibu kota Provinsi Sulawesi Selatan'],
    options: ['Makassar', 'Manado', 'Palembang', 'Balikpapan'],
  },
  {
    answer: 'Yogyakarta',
    clues: ['Gudeg manis & kopi joss arang membara', 'Identik dengan Jalan Malioboro dan Tugu', 'Daerah Istimewa di Pulau Jawa'],
    options: ['Solo', 'Semarang', 'Yogyakarta', 'Malang'],
  },
  {
    answer: 'Padang',
    clues: ['Rumah Gadang dengan atap bagonjong', 'Kuliner rendangnya diakui dunia', 'Ibu kota Provinsi Sumatera Barat'],
    options: ['Medan', 'Padang', 'Bengkulu', 'Pekanbaru'],
  },
  {
    answer: 'Bandung',
    clues: ['Surganya seblak, batagor, dan kafe estetik', 'Jalan Braga dan Gedung Sate jadi ikon utama', 'Dijuluki Paris van Java di Jawa Barat'],
    options: ['Bogor', 'Bandung', 'Tasikmalaya', 'Cirebon'],
  },
  {
    answer: 'Surabaya',
    clues: ['Identik dengan Rawon, Rujak Cingur, dan Sate Klopo', 'Punya Jembatan Suramadu dan Tugu Pahlawan', 'Dijuluki Kota Pahlawan di Jawa Timur'],
    options: ['Malang', 'Surabaya', 'Sidoarjo', 'Kediri'],
  },
  {
    answer: 'Medan',
    clues: ['Terkenal dengan Bika Ambon, Soto, dan Durian Ucok', 'Punya Istana Maimun yang megah', 'Kota terbesar di Pulau Sumatera'],
    options: ['Palembang', 'Medan', 'Aceh', 'Jambi'],
  },
  {
    answer: 'Denpasar',
    clues: ['Aroma canang sari dan kuliner Ayam Betutu', 'Dekat dengan Pantai Sanur dan Kuta', 'Ibu kota Provinsi Bali'],
    options: ['Mataram', 'Denpasar', 'Kupang', 'Banyuwangi'],
  },
  {
    answer: 'Palembang',
    clues: ['Pempek kapal selam dan kuah cuko pedas manis', 'Dibelai Sungai Musi dengan Jembatan Ampera', 'Ibu kota Sumatera Selatan'],
    options: ['Lampung', 'Palembang', 'Jambi', 'Bengkulu'],
  },
  {
    answer: 'Manado',
    clues: ['Bubur Tinutuan & sambal rica-rica super pedas', 'Gerbang menuju Taman Laut Bunaken', 'Ibu kota Sulawesi Utara'],
    options: ['Gorontalo', 'Manado', 'Palu', 'Ambon'],
  },
  {
    answer: 'Malang',
    clues: ['Bakso kuah hangat dan wisata kebun apel', 'Udaranya sejuk dikelilingi Gunung Arjuno & Semeru', 'Kota pendidikan favorit di Jawa Timur'],
    options: ['Malang', 'Solo', 'Bogor', 'Bandung'],
  },
  {
    answer: 'Banjarmasin',
    clues: ['Soto Banjar dan kain Sasirangan khas', 'Terkenal dengan julukan Kota Seribu Sungai & Pasar Terapung', 'Berada di Kalimantan Selatan'],
    options: ['Pontianak', 'Banjarmasin', 'Samarinda', 'Balikpapan'],
  },
  {
    answer: 'Jayapura',
    clues: ['Papeda ikan kuah kuning dan Danau Sentani', 'Punya Jembatan Youtefa megah di teluk biru', 'Ibu kota Provinsi Papua'],
    options: ['Sorong', 'Ambon', 'Jayapura', 'Merauke'],
  },
  {
    answer: 'Semarang',
    clues: ['Lumpia renyah dan Bandeng Presto', 'Punya bangunan bersejarah Lawang Sewu dan Kota Lama', 'Ibu kota Provinsi Jawa Tengah'],
    options: ['Semarang', 'Solo', 'Tegal', 'Kudus'],
  },
  {
    answer: 'Solo',
    clues: ['Nasi Liwet, Serabi Notosuman, dan Selat', 'Terkenal dengan Keraton Kasunanan & Pasar Klewer', 'Sering disebut Surakarta di Jawa Tengah'],
    options: ['Yogyakarta', 'Solo', 'Madiun', 'Magelang'],
  },
  {
    answer: 'Bogor',
    clues: ['Asinan, Soto Mie, dan Toge Goreng', 'Punya Kebun Raya luas dan Istana Kepresidenan', 'Dijuluki Kota Hujan dekat Jakarta'],
    options: ['Depok', 'Bogor', 'Sukabumi', 'Bandung'],
  },
  {
    answer: 'Balikpapan',
    clues: ['Kepiting saus padang dan Mantau lembut', 'Kota pelabuhan modern dekat kawasan IKN', 'Kota pesisir bersih di Kalimantan Timur'],
    options: ['Samarinda', 'Balikpapan', 'Banjarmasin', 'Pontianak'],
  },
  {
    answer: 'Pontianak',
    clues: ['Chai Kue, Bubur Pedas, dan Es Lidah Buaya', 'Punya Tugu Khatulistiwa yang dilalui garis 0 derajat', 'Ibu kota Kalimantan Barat'],
    options: ['Pontianak', 'Palangkaraya', 'Tarakan', 'Banjarmasin'],
  },
  {
    answer: 'Ambon',
    clues: ['Ikan Kuah Kuning, Kohu-Kohu, dan lagu Rasa Sayange', 'Dijuluki "City of Music" oleh UNESCO', 'Ibu kota Provinsi Maluku'],
    options: ['Ternate', 'Ambon', 'Kupang', 'Kendari'],
  },
  {
    answer: 'Mataram',
    clues: ['Ayam Taliwang super pedas dan Plecing Kangkung', 'Berada di Pulau Lombok dekat Gunung Rinjani', 'Ibu kota Nusa Tenggara Barat'],
    options: ['Denpasar', 'Mataram', 'Kupang', 'Bima'],
  },
  {
    answer: 'Banda Aceh',
    clues: ['Mie Aceh rempah dan Kopi Sanger saring tinggi', 'Punya Masjid Raya Baiturrahman yang megah', 'Ibu kota provinsi paling barat Indonesia'],
    options: ['Medan', 'Banda Aceh', 'Padang', 'Pekanbaru'],
  },
  {
    answer: 'Cirebon',
    clues: ['Empal Gentong, Nasi Jamblang, dan Tahu Gejrot', 'Punya Keraton Kasepuhan dan motif batik Mega Mendung', 'Kota Udang di pesisir utara Jawa Barat'],
    options: ['Cirebon', 'Indramayu', 'Tegal', 'Brebes'],
  },
];

export const NONGKRONG_POLLS = [
  { q: 'Malam ini lanjut apa?', a: 'Mabar Party Game', b: 'Deep Talk Santai' },
  { q: 'Minuman wajib begadang?', a: 'Es Kopi Susu', b: 'Wedang Jahe' },
  { q: 'Tim bubur ayam?', a: 'Diaduk Rata', b: 'Tidak Diaduk' },
  { q: 'Cemilan angkringan #1?', a: 'Sate Usus & Kulit', b: 'Mendoan Hangat' },
  { q: 'Enaknya liburan ke mana?', a: 'Pantai Senja', b: 'Gunung Adem' },
  { q: 'Mabar paling seru?', a: 'Impostor Nusantara', b: 'Gambar & Tebak' },
  { q: 'Tim Indomie?', a: 'Goreng Original', b: 'Kuah Soto / Kari' },
  { q: 'Suka lagu apa pas nongkrong?', a: 'Indie Senja', b: 'Pop Nostalgia 2000-an' },
  { q: 'Lebih tim mana?', a: 'Begadang Malam', b: 'Bangun Pagi Segar' },
  { q: 'Gorengan wajib?', a: 'Bakwan Crispy', b: 'Tahu Isi Pedas' },
];

export interface StoryScenario {
  title: string;
  nodes: { text: string; choices: { label: string; next: number }[] }[];
}

export const STORY_SCENARIOS: StoryScenario[] = [
  {
    title: 'Misteri Warung Kopi Tua Bandung',
    nodes: [
      {
        text: 'Kalian bertiga menemukan peta kuno terlipat di balik menu warung kopi tua di Jalan Braga. Peta itu menunjuk dua lokasi misterius…',
        choices: [
          { label: 'Ikuti jalur rahasia menuju Pasar Malam Tua', next: 1 },
          { label: 'Naik kereta malam menuju stasiun tua di Yogyakarta', next: 2 },
        ],
      },
      {
        text: 'Di Pasar Malam Tua, penjaga stand kelereng menawarkan kunci emas kalau kalian bisa menjawab teka-tekinya!',
        choices: [
          { label: 'Terima tantangan balap kelereng sang penjaga', next: 3 },
          { label: 'Tukar dengan seporsi martabak hangat untuk berdamai', next: 4 },
        ],
      },
      {
        text: 'Di peron stasiun Yogyakarta, alunan angklung misterius menuntun kalian ke sebuah kafe rahasia yang buka hanya saat senja.',
        choices: [
          { label: 'Buka pintu kayu berukir batik kawung', next: 3 },
          { label: 'Ketuk tiga kali sambil mengucap "Teman jauh, serasa dekat"', next: 4 },
        ],
      },
      {
        text: 'Di balik pintu rahasia, kalian menemukan mesin arcade retro tahun 1998 yang menyala otomatis dengan tulisan "INSERT BESTIE COIN"!',
        choices: [
          { label: 'Tekan tombol Start bersama-sama!', next: 5 },
          { label: 'Buka laci rahasia di bawah mesin arcade', next: 5 },
        ],
      },
      {
        text: 'Sang penjaga tersenyum lebar dan menyajikan teko wedang jahe emas yang aromanya langsung membuat seluruh kota terasa hangat.',
        choices: [
          { label: 'Minum bersama dan baca pesan di dasar cangkir', next: 5 },
          { label: 'Ajak penjaga ikut nongkrong di room TEMU!', next: 5 },
        ],
      },
      {
        text: 'Harta karunnya ternyata bukan emas — melainkan sebuah ruang nongkrong abadi tempat semua sahabat lintas Nusantara bisa bertemu kapan saja. Tamat!',
        choices: [],
      },
    ],
  },
  {
    title: 'Ekspedisi Gerobak Cilok Legendaris',
    nodes: [
      {
        text: 'Rumor menyebar di grup tongkrongan: ada gerobak cilok bumbu kacang paling enak sedunia yang hanya muncul saat gerimis sore!',
        choices: [
          { label: 'Cari ke alun-alun kota sambil naik becak', next: 1 },
          { label: 'Ikuti aroma bumbu kacang ke gang belakang kampus', next: 2 },
        ],
      },
      {
        text: 'Di tengah alun-alun, abang becak tahu lokasinya tapi minta kalian menyanyikan 1 baris lagu daerah sebagai ongkos!',
        choices: [
          { label: 'Nyanyi Rasa Sayange sekencang mungkin', next: 3 },
          { label: 'Tantang abang becak adu Suit Nusantara', next: 3 },
        ],
      },
      {
        text: 'Di gang kampus, seekor kucing oren berdiri di depan gerobak bercahaya seolah menjadi penjaga resep rahasia.',
        choices: [
          { label: 'Kasih kucing oren satu tusuk cilok duluan', next: 3 },
          { label: 'Sapa sopan: "Permisi Mpus, mau beli sepuluh ribu!"', next: 3 },
        ],
      },
      {
        text: 'Begitu gigitan pertama masuk, petir rasa gurih-manis-pedas menyambar! Kalian resmi jadi anggota Klub Kuliner Tengah Malam Nusantara. Tamat!',
        choices: [],
      },
    ],
  },
  {
    title: 'Konser Rahasia di Pantai Losari',
    nodes: [
      {
        text: 'Saat matahari terbenam di Makassar, panggung kayu misterius muncul di tepi laut dengan 3 mikrofon menyala hangat.',
        choices: [
          { label: 'Naik panggung dan mulai akustikan bareng', next: 1 },
          { label: 'Buka live voice room biar bestie di Jawa & Sumatera ikut dengar', next: 2 },
        ],
      },
      {
        text: 'Penonton mulai berkumpul membawa pisang epe hangat dan bertepuk tangan mengikuti irama lagu kalian!',
        choices: [
          { label: 'Lanjutkan dengan medley lagu daerah Nusantara', next: 3 },
          { label: 'Ajak penonton naik panggung bikin paduan suara dadakan', next: 3 },
        ],
      },
      {
        text: 'Tiba-tiba 50 teman dari berbagai kota bergabung di voice room dan ikut bernyanyi serempak melewati jarak ribuan kilometer!',
        choices: [
          { label: 'Rekam kenangan foto polaroid bareng di layar', next: 3 },
          { label: 'Tutup konser dengan kembang api senja!', next: 3 },
        ],
      },
      {
        text: 'Malam itu membuktikan satu hal: sejauh apa pun pulau memisahkan, musik dan tawa selalu membuat kita serasa dekat. Tamat!',
        choices: [],
      },
    ],
  },
];
