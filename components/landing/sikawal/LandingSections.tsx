import Link from "next/link";
import { Icon } from "./Icon";
import { LandingPhoto } from "./LandingPhoto";
import { PhoneMockup } from "./PhoneMockup";

const PHOTOS = {
  bedroom:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuDQt8rMKwoWmIRYwESJ4iRSVyhcdzT5rN7ca1OCaAo0OCuSzR6BlXZFTBoO9_wrnIpKOvP7cRC8c0Lpchoxgwuz65dhNNneOiosSE30d74rMlj8POhFWA9wSsttqO5aHnFoioYZBTFLitut9DE9g4PPiQ7YO7fGE5GNNThRETKs3Ha8TJwrUvEqsOy9MCgnsa_gigeYLJUOltm56Y3pg8w31-Ob216pgt9S8Yh_Fvs",
  community:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCx0Qv5AjXFRKahL30H66z5MLhfTgYxvORCvsiUzZADRoe493pCz2C6TaZVE9EgIy8-u1hgkxJZQTs1L3vrk_G0qExsEhjb4C-6_FKGqCgEH9QzcsCUS_nELFqOjtXrmY-zDQpbKGXWmzQMR-UVKobrPVtDaXJq22er2alZxSm4iMp3jUwiajoejRTi9mWQzoSWWJZbws-gkruuCQysBPku_WIW_sbAY13qgnch1gA",
  elder:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCyzmhZjp-4DQvbNdpm9BJH_ZKi4c-Nj57CXO-PTn2cRgkkAk0rZ3CxSMvWGH20TBpKerkPCu1uJ0gqPIpQiLfzcoD7VO1zltqiWVrsYtPF-9p3o8QI6-m0GI7zwUvlXOgW2sjI4Z178Ax9t4oqk6WXbSxRGkZZlkTVl8rO0moVxPgpoMXCBIgX6HQJvUfUCee4w0pCUo9F2AuC7KdBumHt-WGYcyUqYEg2H1G16P0",
  wardrobe:
    "https://lh3.googleusercontent.com/aida-public/AB6AXuDAIXHwySza5p2dK_5qYy1c05ZfPp6-q8rS8NlRa-3p4r-CfGCj5mUjsmzvkQNtd2L4jWiJ6ScHly7sY0jpEq3zV_F8Ny19EtThnDpTUHTjx6JqhGTzGqTwo1SEfsuQwRo6HOHJQaGeh792VEpCbym94FZWXsJhPzxDTRye8s6-kuTXwYo20NfVeWg8-hCaAZwf8ylPjSBJnKBnde-cqDJv9F5ltrUpxTwR7B-lSJI",
  bag: "https://lh3.googleusercontent.com/aida-public/AB6AXuCgzRmThCdVgT02eNIuIlq_wNrOe2e3yg1HyPSYPIbFOGSXb0e6aHl-r_91x0ejo7oMlhzOyIkTkaxjnCaby-ptwzD9L9hMnKynybRKQMUWISY895pSGzlzwvqWftrAqxwge3zQhRq8nQAvA2kiTOCp4KLLWcoThk8YYdkrjT3TVRMeg4jd0PihjlEa087WVJqjz6iZBBLNKH_jWXTC6BCxMnFICz56X5Er1Ej8JdI",
};

const PRIVACY_ROWS = [
  { icon: "delete_sweep", title: "Dihapus Otomatis", text: "Foto hilang setelah diproses, tanpa jejak penyimpanan." },
  { icon: "badge", title: "Tanpa NIK/KTP", text: "Kami tidak meminta data identitas atau dokumen kependudukan." },
  { icon: "no_accounts", title: "Tidak Dibagikan", text: "Data Anda tidak dijual ke pihak lain." },
];

const AUDIENCE_ROWS = [
  { icon: "home", title: "Warga", text: "Cek rumah dan minta bantuan saat darurat." },
  { icon: "groups", title: "Pengurus RT", text: "Pantau kesiapan lingkungan." },
  { icon: "corporate_fare", title: "BPBD", text: "Lihat kesiapan wilayah dan kirim panduan resmi." },
];

const GUIDES = [
  {
    tag: "Panduan",
    date: "12 Mei 2025",
    title: "Cara Mengamankan Lemari di Kamar Tidur",
    photo: PHOTOS.wardrobe,
    alt: "Lemari kamar tidur terpasang aman di dinding",
  },
  {
    tag: "Tips",
    date: "8 Mei 2025",
    title: "Menyiapkan Tas Siaga untuk Keluarga",
    photo: PHOTOS.bag,
    alt: "Tas siaga keluarga berisi perlengkapan darurat",
  },
];

export function PrivacySection() {
  return (
    <section id="privasi" aria-labelledby="judul-privasi">
      <div className="w two">
        <div className="pb rv">
          <div className="card">
            <div className="card-top">
              <b>
                <Icon name="lock" /> Foto Kamar
              </b>
              <span className="chip">
                <Icon name="check_circle" />
                Dihapus
              </span>
            </div>
            <LandingPhoto src={PHOTOS.bedroom} alt="Kamar tidur rapi dengan jalur keluar bebas" />
            <p>Diproses di HP Anda, lalu langsung hilang.</p>
          </div>
        </div>

        <div className="rv">
          <span className="pill">
            <Icon name="verified_user" size={18} />
            Jaminan Privasi
          </span>
          <h2 id="judul-privasi">Foto Kamar Anda Langsung Dihapus</h2>
          <div className="big">
            <div>
              <strong>0 foto</strong>
              <span>disimpan di server</span>
            </div>
            <div>
              <strong>0 NIK</strong>
              <span>tidak pernah diminta</span>
            </div>
          </div>
          {PRIVACY_ROWS.map((row, index) => (
            <div className={index === 0 ? "row first" : "row"} key={row.title}>
              <span className="ic g">
                <Icon name={row.icon} />
              </span>
              <div>
                <h3>{row.title}</h3>
                <p>{row.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AudienceSection() {
  return (
    <section id="untuk-siapa" className="white" aria-labelledby="judul-untuk-siapa">
      <div className="w two even">
        <div className="rv">
          <h2 id="judul-untuk-siapa">
            Satu Aplikasi untuk <em>Seluruh Warga</em>
          </h2>
          <p className="lead">Menghubungkan ruang keluarga, lingkungan RT, dan respons cepat tingkat wilayah.</p>
          {AUDIENCE_ROWS.map((row) => (
            <div className="row" key={row.title}>
              <span className="ic">
                <Icon name={row.icon} />
              </span>
              <div>
                <h3>{row.title}</h3>
                <p>{row.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="pw rv">
          <LandingPhoto src={PHOTOS.community} alt="Warga dan relawan RT bergotong royong" />
          <div className="fc a">
            <Icon name="location_on" size={20} color="var(--p)" /> Peta Relawan RT
            <div className="map" aria-hidden="true">
              <span className="pin" style={{ left: "18%", top: "20%" }} />
              <span className="pin" style={{ left: "55%", top: "55%" }} />
              <span className="pin m" style={{ left: "78%", top: "18%" }} />
            </div>
          </div>
          <div className="fc b">
            <div className="fc-head">
              <span>Kesiapan Lingkungan</span>
              <span className="v">80%</span>
            </div>
            <div className="bar" aria-hidden="true">
              <b />
            </div>
            <small>RT 04 / RW 08</small>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CtaBanner() {
  return (
    <section aria-labelledby="judul-ajakan">
      <div className="w">
        <div className="bn rv">
          <PhoneMockup
            label="Contoh layar chat Bantuan Relawan RT: relawan menanyakan jalur pintu depan, Bu Sari menjawab sudah aman."
            statusIcons={["wifi", "battery_full"]}
          >
            <div className="chat-head">
              <span className="ic g">
                <Icon name="support_agent" />
              </span>
              <div>
                <b>Bantuan Relawan RT</b>
                <br />
                <small>● Siaga aktif</small>
              </div>
            </div>
            <div className="bub">Bu Sari, jalur pintu depan sudah aman?</div>
            <div className="bub me">Sudah aman, Pak. Terima kasih!</div>
            <div className="inp">Ketik pesan darurat…</div>
          </PhoneMockup>
          <div>
            <h2 id="judul-ajakan">
              Siap? Mulai Siapkan Rumah Aman Bersama <em>SIKAWAL</em>
            </h2>
            <p className="bn-text">Hanya butuh 5 menit agar keluarga tidur lebih tenang dan terhubung saat darurat.</p>
            <Link className="btn bm lg" href="/register">
              Daftar Gratis
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function StorySection() {
  return (
    <section id="cerita-warga" className="story" aria-label="Cerita warga">
      <div className="w two">
        <div className="cb rv">
          <LandingPhoto src={PHOTOS.elder} alt="Bu Lastri, warga lansia, memegang ponsel" />
        </div>
        <figure className="rv" style={{ margin: 0 }}>
          <div className="q">
            <Icon name="format_quote" />
          </div>
          <blockquote>
            “Dulu saya bingung harus mulai dari mana. Sekarang saya tahu mana yang perlu dirapikan di rumah.”
          </blockquote>
          <figcaption className="who">
            <b>Bu Lastri</b>
            <span>Warga RT 05, 68 tahun</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export function GuideSection() {
  return (
    <section id="panduan" className="white" aria-labelledby="judul-panduan">
      <div className="w pg">
        <div className="rv">
          <h2 id="judul-panduan">
            Panduan <em>Siaga</em> Terbaru
          </h2>
          <p className="lead">Kiat praktis, langkah demi langkah, mudah diterapkan di setiap sudut rumah.</p>
          <Link className="btn bo" href="/warga">
            Lihat Semua Panduan
          </Link>
        </div>
        <div className="cs rv">
          {GUIDES.map((guide) => (
            <Link className="art" href="/warga" key={guide.title}>
              <LandingPhoto src={guide.photo} alt={guide.alt} />
              <span className="tag">{guide.tag}</span>
              <small>{guide.date}</small>
              <h3>{guide.title}</h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
