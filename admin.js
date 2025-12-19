// admin.js

// Supabase Başlat
const supabase = window.supabase.createClient(CONFIG.PROJECT_URL, CONFIG.ANON_KEY);
const listeDiv = document.getElementById('liste');

// Güvenlik
const sifre = prompt("Yönetici Şifresi:");
if(sifre !== "serkan123") {
    document.body.innerHTML = "<h2 style='text-align:center; color:red; margin-top:50px;'>⛔ Erişim Reddedildi</h2>";
    throw new Error("Wrong password");
}

async function randevulariGetir() {
    listeDiv.innerHTML = '<p style="text-align:center; color:#888;">Yükleniyor...</p>';
    
    const { data, error } = await supabase
        .from('randevular')
        .select('*')
        .order('tarih', { ascending: true })
        .order('saat', { ascending: true });

    if (error) {
        alert("Hata: " + error.message);
        return;
    }

    listeDiv.innerHTML = '';
    
    if(data.length === 0) {
        listeDiv.innerHTML = '<p style="text-align:center; color:#888;">Henüz randevu yok.</p>';
        return;
    }

    data.forEach(randevu => {
        const div = document.createElement('div');
        div.className = 'randevu-card';
        div.innerHTML = `
            <div>
                <div style="color:#d4af37; font-weight:bold;">${randevu.tarih} - ${randevu.saat}</div>
                <div style="font-size:0.9rem;">${randevu.isim}</div>
                <div style="font-size:0.8rem; color:#888;">${randevu.telefon}</div>
            </div>
            <button class="delete-btn" onclick="randevuSil(${randevu.id}, this)">İptal</button>
        `;
        listeDiv.appendChild(div);
    });
}

// Global fonksiyona ata (HTML'den erişilebilsin diye window'a ekliyoruz)
window.randevuSil = async function(id, btn) {
    if(!confirm("Silmek istediğine emin misin?")) return;
    
    btn.textContent = "...";
    const { error } = await supabase.from('randevular').delete().eq('id', id);
    
    if(!error) {
        btn.parentElement.remove();
    } else {
        alert("Silinemedi");
    }
}

// Başlat
randevulariGetir();