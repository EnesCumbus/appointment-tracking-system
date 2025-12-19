// app.js

// Supabase Başlat
const supabase = window.supabase.createClient(CONFIG.PROJECT_URL, CONFIG.ANON_KEY);

const timeSlotsContainer = document.getElementById('timeSlots');
const selectedTimeInput = document.getElementById('selectedTime');
const selectedServiceInput = document.getElementById('selectedService'); // Yeni
const dateInput = document.getElementById('date');
const loadingText = document.getElementById('loadingText');
const servicesContainer = document.getElementById('servicesContainer'); // Yeni

const hours = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00'];

// --- 1. HİZMETLERİ DB'DEN ÇEK ---
async function fetchServices() {
    servicesContainer.innerHTML = '<p style="color:gray;">Hizmetler yükleniyor...</p>';
    
    const { data, error } = await supabase
        .from('hizmetler')
        .select('*')
        .order('id', { ascending: true });

    if (error) {
        console.error("Hata:", error);
        servicesContainer.innerHTML = '<p style="color:red;">Fiyat listesi yüklenemedi.</p>';
        return;
    }

    servicesContainer.innerHTML = ''; // Temizle

    data.forEach(service => {
        const div = document.createElement('div');
        div.className = 'service-card';
        div.onclick = () => selectService(div, service.baslik);
        div.innerHTML = `
            <span>${service.baslik}</span>
            <span class="price">${service.fiyat}</span>
        `;
        servicesContainer.appendChild(div);
    });
}

function selectService(element, serviceName) {
    // Diğer seçili olanları kaldır
    document.querySelectorAll('.service-card').forEach(card => card.classList.remove('active'));
    // Tıklanana ekle
    element.classList.add('active');
    // Inputa yaz
    selectedServiceInput.value = serviceName;
}

// --- 2. SAATLERİ OLUŞTUR ---
function renderTimeSlots() {
    timeSlotsContainer.innerHTML = '';
    hours.forEach(time => {
        const btn = document.createElement('div');
        btn.className = 'time-btn';
        btn.textContent = time;
        btn.onclick = () => selectTime(btn, time);
        timeSlotsContainer.appendChild(btn);
    });
}

// Tarih değişince dolu saatleri kontrol et
// Tarih değişince dolu saatleri ve GEÇMİŞ SAATLERİ kontrol et
dateInput.addEventListener('change', async function() {
    const secilenTarih = this.value;
    if (!secilenTarih) return;

    // 1. Önce her şeyi sıfırla (Temizle)
    selectedTimeInput.value = "";
    document.querySelectorAll('.time-btn').forEach(btn => {
        btn.classList.remove('selected', 'disabled');
        btn.style.pointerEvents = 'auto';
        btn.style.opacity = '1'; // Görünümü düzelt
    });

    loadingText.style.display = 'inline';

    // --- YENİ KISIM: GEÇMİŞ SAATLERİ KAPAT ---
    const bugun = new Date();
    // "yyyy-mm-dd" formatında bugünün tarihi
    const bugunTarihStr = bugun.toISOString().split('T')[0]; 
    const suankiSaat = bugun.getHours(); // Örn: 14

    // Eğer müşteri BUGÜNÜ seçtiyse
    if (secilenTarih === bugunTarihStr) {
        document.querySelectorAll('.time-btn').forEach(btn => {
            // Butonun saatini al (Örn: "13:00" -> 13)
            const btnSaat = parseInt(btn.textContent.split(':')[0]);

            // Eğer butonun saati şu anki saatten küçükse veya eşitse (o saat geçtiyse)
            // Not: Eşitse de kapatıyorum (Saat 14:10 ise 14:00 randevusu alınamasın)
            if (btnSaat <= suankiSaat) {
                btn.classList.add('disabled');
                btn.style.pointerEvents = 'none'; // Tıklamayı engelle
            }
        });
    }
    // ------------------------------------------

    // 2. VERİTABANI KONTROLÜ (Dolu saatleri kapat)
    const { data, error } = await supabase
        .from('randevular')
        .select('saat')
        .eq('tarih', secilenTarih);

    if (!error) {
        const doluSaatler = data.map(k => k.saat);
        document.querySelectorAll('.time-btn').forEach(btn => {
            // Zaten geçmiş saat diye kapatmadıysak, dolu diye kapat
            if (doluSaatler.includes(btn.textContent)) {
                btn.classList.add('disabled');
                btn.style.pointerEvents = 'none';
            }
        });
    }
    loadingText.style.display = 'none';
});

function selectTime(element, time) {
    if (element.classList.contains('disabled')) return;
    document.querySelectorAll('.time-btn').forEach(btn => btn.classList.remove('selected'));
    element.classList.add('selected');
    selectedTimeInput.value = time;
}

// --- 3. RANDEVUYU KAYDET VE WHATSAPP'A YÖNLENDİR ---
document.getElementById('bookingForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const btn = document.querySelector('.submit-btn');
    
    // Verileri Al
    const tarih = document.getElementById('date').value;
    const saat = document.getElementById('selectedTime').value;
    const hizmet = document.getElementById('selectedService').value;
    const isim = document.getElementById('name').value;
    const telefon = document.getElementById('phone').value;

    // Kontroller
    if(!hizmet) { Swal.fire({ icon: 'warning', title: 'Hizmet Seçmediniz', text: 'Lütfen işlem seçin.', confirmButtonColor: '#d4af37'}); return; }
    if(!saat) { Swal.fire({ icon: 'warning', title: 'Saat Seçmediniz', text: 'Lütfen saat seçin.', confirmButtonColor: '#d4af37'}); return; }

    btn.disabled = true;
    btn.textContent = "İşleniyor...";

    // 1. Supabase'e Kaydet
    const { error } = await supabase.from('randevular').insert([{
        tarih: tarih, saat: saat, isim: isim, telefon: telefon, secilen_hizmet: hizmet
    }]);

    if (error) {
        Swal.fire({ icon: 'error', title: 'Hata!', text: error.message });
        btn.disabled = false;
        btn.textContent = "Tekrar Dene";
    } else {
        // --- 2. WHATSAPP YÖNLENDİRMESİ ---
        await Swal.fire({
            icon: 'success',
            title: 'Randevunuz Alındı! 🎉',
            text: 'İşlemi hızlandırmak için Serkan Bey\'e WhatsApp üzerinden bilgi mesajı göndermek ister misiniz?',
            showCancelButton: true,
            confirmButtonText: '<i class="fa-brands fa-whatsapp"></i> Evet, Bilgi Ver',
            cancelButtonText: 'Hayır, Gerek Yok',
            confirmButtonColor: '#25D366', // WhatsApp Yeşili
            cancelButtonColor: '#333',
            reverseButtons: true
        }).then((result) => {
            if (result.isConfirmed) {
                // Mesajı Hazırla
                // Tarihi daha okunur yapalım (yyyy-mm-dd -> dd.mm.yyyy)
                const tarihParcali = tarih.split('-');
                const guzelTarih = `${tarihParcali[2]}.${tarihParcali[1]}.${tarihParcali[0]}`;

                const mesaj = `Merhaba Serkan Bey, ben *${isim}*.\n🗓️ *${guzelTarih}* günü saat *${saat}* için *${hizmet}* randevusu aldım.\nOnaylıyor musunuz?`;
                
                // Linki oluştur ve aç (Serkan'ın numarası: 905458317732)
                window.open(`https://wa.me/905458317732?text=${encodeURIComponent(mesaj)}`, '_blank');
            }
        });
        
        // Sayfayı yenile
        location.reload();
    }
});

// Animasyonlar
const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('show');
    });
});
document.querySelectorAll('.hidden').forEach((el) => observer.observe(el));

// Başlangıç
renderTimeSlots();
fetchServices(); // Fiyatları Çek

// --- RANDEVULARIM / İPTAL SİSTEMİ ---

// Modalı Aç/Kapat
function openCheckModal() {
    document.getElementById('checkModal').style.display = 'flex';
}
function closeCheckModal() {
    document.getElementById('checkModal').style.display = 'none';
    resetCheckModal();
}
function resetCheckModal() {
    document.getElementById('checkLogin').style.display = 'block';
    document.getElementById('checkList').style.display = 'none';
    document.getElementById('checkName').value = '';
    document.getElementById('checkPhone').value = '';
}

// Randevuları Getir
// Randevuları Getir (Güncellenmiş - Harf Duyarsız)
// Randevuları Getir (BOŞLUK SORUNU ÇÖZÜLDÜ)
// Randevuları Getir (HATA AYIKLAMA + TIRNAK İŞARETİ EKLENDİ)
async function myAppointments() {
    const isim = document.getElementById('checkName').value.trim();
    let telefonInput = document.getElementById('checkPhone').value.trim();
    
    // 1. Temizlenmiş Telefon (Sadece Rakamlar)
    const telefon = telefonInput.replace(/\D/g, ''); 

    if (!isim || !telefon) {
        Swal.fire('Eksik Bilgi', 'Lütfen adınızı ve telefonunuzu girin.', 'warning');
        return;
    }

    const btn = document.querySelector('#checkLogin .submit-btn');
    const originalText = btn.textContent;
    btn.textContent = "Sorgulanıyor...";
    btn.disabled = true;

    console.log("Sorgu Başlıyor...");
    console.log("Aranan İsim:", isim);
    console.log("Aranan Telefon:", telefon);

    // 2. SUPABASE SORGUSU (GÜNCELLENDİ: Tırnak İşaretleri Eklendi)
    // Tırnaklar sayesinde "0545..." metin olarak aranır, 0 silinmez.
    const { data, error } = await supabase
        .from('randevular')
        .select('*')
        // DİKKAT: Aşağıdaki satırda telefon.eq."..." tırnakları eklendi
        .or(`telefon.eq."${telefon}",telefon.eq."${telefonInput}"`) 
        .ilike('isim', `%${isim}%`) 
        .order('tarih', { ascending: true });

    btn.textContent = originalText;
    btn.disabled = false;

    // Hata varsa Konsola yaz
    if (error) {
        console.error("SUPABASE HATASI:", error);
        Swal.fire('Hata', 'Bağlantı hatası: ' + error.message, 'error');
        return;
    }

    console.log("Gelen Veri:", data); // Veriyi konsolda görebilirsin

    if (!data || data.length === 0) {
        Swal.fire({
            icon: 'info',
            title: 'Bulunamadı',
            text: 'Kayıt bulunamadı. Lütfen isminizi ve numaranızı randevu alırken girdiğiniz gibi yazdığınızdan emin olun.',
            confirmButtonColor: '#d4af37'
        });
        return;
    }

    // Listeyi Göster
    document.getElementById('checkLogin').style.display = 'none';
    document.getElementById('checkList').style.display = 'block';
    const listDiv = document.getElementById('myApptList');
    listDiv.innerHTML = '';

    data.forEach(randevu => {
        // Tarih ve İptal Kuralı
        const randevuZamani = new Date(`${randevu.tarih}T${randevu.saat}`);
        const suAn = new Date();
        const farkMs = randevuZamani - suAn;
        const farkSaat = farkMs / (1000 * 60 * 60);

        let iptalButonu = '';
        
        if (farkMs < 0) {
            iptalButonu = `<span style="color:#666; font-size:0.8rem; font-style:italic;">Tamamlandı</span>`;
        } else if (farkSaat < 12) {
            iptalButonu = `<button class="cancel-btn" style="background:#444; cursor:not-allowed;" disabled title="Son 12 saat kala iptal edilemez.">İptal (Kilitli)</button>`;
        } else {
            iptalButonu = `<button class="cancel-btn" onclick="cancelMyAppointment(${randevu.id})">İptal Et</button>`;
        }

        const div = document.createElement('div');
        div.className = 'appt-item';
        div.innerHTML = `
            <div class="appt-info" style="flex:1;">
                <div style="color:var(--primary); font-weight:bold; margin-bottom:5px;">${randevu.secilen_hizmet || 'İşlem Yok'}</div>
                <div style="color:#fff;">📅 ${randevu.tarih} <span style="margin:0 5px;">|</span> 🕒 ${randevu.saat}</div>
                <div style="color:#888; font-size:0.8rem; margin-top:5px;">${randevu.isim}</div>
            </div>
            <div style="margin-left:15px;">
                ${iptalButonu}
            </div>
        `;
        listDiv.appendChild(div);
    });
}

// Randevu İptal Etme ve WhatsApp Bildirimi
async function cancelMyAppointment(id) {
    // 1. Önce silinecek randevunun bilgilerini çekelim (Mesajda kullanmak için)
    // Silmeden önce çekmezsek veriler kaybolur!
    const { data: silinecekVeri, error: fetchError } = await supabase
        .from('randevular')
        .select('*')
        .eq('id', id)
        .single();

    if (fetchError) {
        console.error("Veri çekme hatası:", fetchError);
        return;
    }

    // 2. Emin misin sorusu
    const result = await Swal.fire({
        title: 'Emin misiniz?',
        text: "Bu randevuyu iptal etmek istediğinize emin misiniz?",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#3085d6',
        confirmButtonText: 'Evet, İptal Et',
        cancelButtonText: 'Vazgeç'
    });

    if (result.isConfirmed) {
        // 3. Silme İşlemi
        const { error } = await supabase
            .from('randevular')
            .delete()
            .eq('id', id);

        if (error) {
            Swal.fire('Hata', error.message, 'error');
        } else {
            // 4. BAŞARILI SİLME VE WHATSAPP SORUSU
            await Swal.fire({
                icon: 'success',
                title: 'Randevu İptal Edildi',
                text: 'Serkan Bey\'e boşalan saat için WhatsApp üzerinden bilgi vermek ister misiniz?',
                showCancelButton: true,
                confirmButtonText: '<i class="fa-brands fa-whatsapp"></i> Evet, Bilgi Ver',
                cancelButtonText: 'Hayır, Gerek Yok',
                confirmButtonColor: '#25D366', // WhatsApp Yeşili
                cancelButtonColor: '#333',
                reverseButtons: true
            }).then((wpResult) => {
                if (wpResult.isConfirmed) {
                    // Tarihi güzelleştir (2025-12-25 -> 25.12.2025)
                    const tarihParcali = silinecekVeri.tarih.split('-');
                    const guzelTarih = `${tarihParcali[2]}.${tarihParcali[1]}.${tarihParcali[0]}`;

                    // İptal Mesajı
                    const mesaj = `Merhaba Serkan Bey, ben *${silinecekVeri.isim}*.\n⚠️ *${guzelTarih}* - Saat *${silinecekVeri.saat}* randevumu iptal etmek zorunda kaldım.\nBilginize, iyi çalışmalar.`;
                    
                    // WhatsApp'ı Aç
                    window.open(`https://wa.me/905458317732?text=${encodeURIComponent(mesaj)}`, '_blank');
                }
            });

            // Listeyi yenile
            myAppointments();
        }
    }
}