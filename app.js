const API_URL = "https://script.google.com/macros/s/AKfycbynyIuojqXqI8uimS7P6ZiB8rAm5U_8N676kHdyqtaSc8zIJooUc-gbmR0vQMtyfFweYA/exec";
const ADMIN_WHATSAPP = "9992623887";

const categorias = [
  "Todas",
  "Abarrotes y Minisúper",
  "Albañilería, Herrería y Carpintería",
  "Automotriz y Transporte",
  "Barberías y Estéticas",
  "Cafeterías y Frapperías",
  "Carnicerías, Pollerías y Verdulerías",
  "Celulares, Electrónica y Cómputo",
  "Climas y Línea Blanca",
  "Comida y Antojitos",
  "Dentistas y Salud Dental",
  "Educación, Clases y Regularización",
  "Electricistas y Plomeros",
  "Eventos, Fiestas y Banquetes",
  "Ferreterías y Materiales",
  "Gimnasios y Deporte",
  "Jardinería y Fumigación",
  "Lavanderías y Limpieza",
  "Mascotas y Veterinaria",
  "Nutriólogos y Bienestar",
  "Papelerías, Copias y Regalos",
  "Postres y Panadería",
  "Ropa, Calzado y Novedades",
  "Salud y Belleza",
  "Servicios Profesionales y Trámites",
  "Snacks y Bebidas"
];


let negocios = [];
let catActiva = "Todas";
let extraActivo = "Todos";
let adminPass = "";
let negocioActual = null;
let logoBase64 = "";
let enlaceDirectoAbierto = false;

let sliderLista = [];
let sliderIndice = 0;
let sliderTimer = null;

document.getElementById("categoria").innerHTML = categorias
  .filter(c => c !== "Todas")
  .map(c => '<option value="' + c + '">' + c + '</option>').join("");

function crearLinkWhatsApp(telefono, texto) {
  const limpio = String(telefono || "").replace(/\D/g, "");
  const numero = limpio.length === 10 ? "52" + limpio : limpio;
  return "https://wa.me" + "/" + numero + "?text=" + encodeURIComponent(texto);
}

function obtenerUbicacionGPS() {
  const btn = document.getElementById("btnGPS");
  const inputMaps = document.getElementById("maps");
  if (!navigator.geolocation) {
    alert("Tu navegador no soporta GPS automático. Puedes pegar tu enlace de Google Maps.");
    return;
  }
  btn.disabled = true;
  btn.innerText = "⏳ Obteniendo...";
  navigator.geolocation.getCurrentPosition(
    function(pos) {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      inputMaps.value = "https://google.com" + "/maps?q=" + lat + "," + lng;
      btn.disabled = false;
      btn.innerText = "✅ Ubicación lista";
    },
    function() {
      alert("No se pudo obtener la ubicación. Asegúrate de dar permiso de ubicación en tu celular.");
      btn.disabled = false;
      btn.innerText = "📍 Usar mi GPS";
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function procesarLogo(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement("canvas");
      const max = 220;
      let w = img.width;
      let h = img.height;
      if (w > h && w > max) { h = Math.round(h * max / w); w = max; }
      else if (h > max) { w = Math.round(w * max / h); h = max; }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      logoBase64 = canvas.toDataURL("image/jpeg", 0.72);
      document.getElementById("logoPreviewImg").src = logoBase64;
      document.getElementById("logoPreviewBox").style.display = "flex";
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function quitarLogo() {
  logoBase64 = "";
  document.getElementById("logoInput").value = "";
  document.getElementById("logoPreviewBox").style.display = "none";
}

function calcularPromedioResenas(resenas) {
  if (!Array.isArray(resenas) || resenas.length === 0) return null;
  const suma = resenas.reduce((acc, r) => acc + (Number(r.estrellas) || 5), 0);
  return {
    promedio: (suma / resenas.length).toFixed(1),
    total: resenas.length
  };
}

function iniciarSliderAleatorio() {
  const activos = negocios.filter(n => n.Estatus === "Activo");
  const wrapper = document.getElementById("sliderDestacado");
  if (activos.length === 0) {
    wrapper.style.display = "none";
    return;
  }
  sliderLista = activos.slice().sort(() => Math.random() - 0.5);
  sliderIndice = 0;
  wrapper.style.display = "block";
  renderSlideActual();

  if (sliderTimer) clearInterval(sliderTimer);
  if (sliderLista.length > 1) {
    sliderTimer = setInterval(() => moverSlider(1), 5000);
  }
}

function moverSlider(delta) {
  if (sliderLista.length === 0) return;
  sliderIndice = (sliderIndice + delta + sliderLista.length) % sliderLista.length;
  renderSlideActual();
}

function renderSlideActual() {
  const n = sliderLista[sliderIndice];
  if (!n) return;
  const waUrl = crearLinkWhatsApp(n.WhatsApp, "Hola, vi *" + n.Nombre + "* en Conkal Conecta y me gustaría pedir información.");
  document.getElementById("sliderContenido").innerHTML =
    '<div class="slider-info">' +
      '<span class="slider-cat">' + n.Categoria + '</span>' +
      '<h2>' + n.Nombre + '</h2>' +
      '<p>' + n.Descripcion + '</p>' +
    '</div>' +
    '<div class="slider-actions">' +
      '<button type="button" class="btn-slider-ver" onclick="abrirDetalle(\'' + n.ID + '\')">Ver perfil</button>' +
      '<a href="' + waUrl + '" target="_blank" rel="noopener" class="btn-slider-wa" onclick="registrarClic(\'' + n.ID + '\')">💬 WhatsApp</a>' +
    '</div>';
}

async function cargarDatos() {
  try {
    const url = adminPass ? API_URL + "?admin=" + encodeURIComponent(adminPass) : API_URL;
    const res = await fetch(url);
    const json = await res.json();
    negocios = (json.data || []).map(n => {
      let resenas = [];
      try { resenas = JSON.parse(n.Resenas || "[]"); } catch(e) {}
      return {
        ...n,
        listaResenas: Array.isArray(resenas) ? resenas : []
      };
    });
    iniciarSliderAleatorio();
    filtrar();
    if (adminPass) renderAdmin();

    if (!enlaceDirectoAbierto) {
      enlaceDirectoAbierto = true;
      const params = new URLSearchParams(window.location.search);
      const idParam = params.get("negocio");
      if (idParam) {
        abrirDetalle(idParam);
      } else if (params.get("registro") === "1") {
        abrirModalRegistro();
      }
    }

    if (negocioActual) {
      const actualizado = negocios.find(item => item.ID === negocioActual.ID);
      if (actualizado) {
        negocioActual = actualizado;
        renderResenasDetalle();
      }
    }
  } catch (err) {
    document.getElementById("contenedorDirectorio").innerHTML =
      '<div class="loader">Error al conectar con Google Sheets. Verifica tu conexión o permisos de Apps Script.</div>';
  }
}

function renderCategorias() {
  document.getElementById("barCategorias").innerHTML = categorias.map(c =>
    '<button type="button" class="cat-pill ' + (c === catActiva ? 'active' : '') + '" onclick="setCat(\'' + c + '\')">' + c + '</button>'
  ).join("");
}

function setCat(c) {
  catActiva = c;
  renderCategorias();
  filtrar();
}

function setFiltroExtra(valor, boton) {
  extraActivo = valor;
  document.querySelectorAll(".qf-btn").forEach(b => b.classList.remove("active"));
  if (boton) boton.classList.add("active");
  filtrar();
}

function crearTarjetaHTML(n) {
  const waUrl = crearLinkWhatsApp(n.WhatsApp, "Hola, vi *" + n.Nombre + "* en Conkal Conecta y me gustaría pedir información.");
  const extrasHtml = n.Extras
    ? String(n.Extras).split(",").map(t => '<span class="tag">' + t.trim() + '</span>').join("")
    : "";
  const rating = calcularPromedioResenas(n.listaResenas);
  const inicial = String(n.Nombre || "N").charAt(0).toUpperCase();
  const ubicacionTexto = n.Ubicacion && String(n.Ubicacion).trim() !== "" ? n.Ubicacion : "Conkal, Yucatán";
  const tieneMaps = n.Maps && String(n.Maps).trim().startsWith("http");

  const logoHtml = n.Logo && String(n.Logo).startsWith("data:image")
    ? '<img src="' + n.Logo + '" class="biz-logo" alt="' + n.Nombre + '">'
    : '<div class="biz-logo-placeholder">' + inicial + '</div>';

  return '<article class="card">' +
    '<div class="card-body" onclick="abrirDetalle(\'' + n.ID + '\')">' +
      '<div class="card-header-flex">' +
        logoHtml +
        '<div>' +
          '<span class="badge">' + n.Categoria + '</span>' +
          (rating ? ' <span class="rating-pill">⭐ ' + rating.promedio + ' (' + rating.total + ')</span>' : '') +
          '<h3>' + n.Nombre + '</h3>' +
        '</div>' +
      '</div>' +
      '<p>' + n.Descripcion + '</p>' +
      (extrasHtml ? '<div class="tags">' + extrasHtml + '</div>' : '') +
      '<div class="card-info-box">' +
        '<span class="info-location">📍 ' + ubicacionTexto + '</span>' +
        (n.Horario ? '<span class="info-hours">🕒 ' + n.Horario + '</span>' : '') +
      '</div>' +
    '</div>' +
    '<div class="card-footer">' +
      '<button type="button" class="btn-ver" onclick="abrirDetalle(\'' + n.ID + '\')">👁️ Ver perfil y reseñas</button>' +
      (tieneMaps ? '<a href="' + n.Maps + '" target="_blank" rel="noopener" class="btn-maps-sm" title="Cómo llegar en Google Maps">📍</a>' : '') +
      '<a href="' + waUrl + '" target="_blank" rel="noopener" class="btn-wa-sm" onclick="registrarClic(\'' + n.ID + '\')" title="Enviar WhatsApp">💬</a>' +
    '</div>' +
  '</article>';
}

function filtrar() {
  const q = document.getElementById("buscador").value.toLowerCase();
  const activos = negocios
    .filter(n => n.Estatus === "Activo")
    .sort((a, b) => String(a.Nombre).localeCompare(String(b.Nombre), "es", { sensitivity: "base" }));

  const lista = activos.filter(n => {
    const matchCat = catActiva === "Todas" || n.Categoria === catActiva;
    const matchExtra = extraActivo === "Todos" || String(n.Extras || "").includes(extraActivo);
    const matchText =
      String(n.Nombre).toLowerCase().includes(q) ||
      String(n.Descripcion).toLowerCase().includes(q) ||
      String(n.Categoria).toLowerCase().includes(q) ||
      String(n.Ubicacion).toLowerCase().includes(q);
    return matchCat && matchExtra && matchText;
  });

  const contenedor = document.getElementById("contenedorDirectorio");
  if (lista.length === 0) {
    contenedor.innerHTML = '<div class="loader">Aún no hay negocios publicados con ese filtro. ¡Sé el primero en registrar el tuyo!</div>';
    return;
  }

  if (catActiva !== "Todas") {
    contenedor.innerHTML = '<div class="grid">' + lista.map(crearTarjetaHTML).join("") + '</div>';
    return;
  }

  const catsOrdenadas = categorias.filter(c => c !== "Todas");
  let htmlFinal = "";
  catsOrdenadas.forEach(cat => {
    const grupo = lista.filter(n => n.Categoria === cat);
    if (grupo.length > 0) {
      htmlFinal +=
        '<section class="cat-section">' +
          '<div class="cat-section-title">' +
            '<span>' + cat + '</span>' +
            '<span class="cat-count">' + grupo.length + '</span>' +
          '</div>' +
          '<div class="grid">' + grupo.map(crearTarjetaHTML).join("") + '</div>' +
        '</section>';
    }
  });

  contenedor.innerHTML = htmlFinal;
}

function compartirNegocio(id) {
  const n = negocios.find(item => item.ID === id);
  if (!n) return;
  const baseUrl = window.location.origin + window.location.pathname;
  const linkDirecto = baseUrl + "?negocio=" + encodeURIComponent(n.ID);
  const textoCompartir = "Mira *" + n.Nombre + "* (" + n.Categoria + ") en Conkal Conecta: " + linkDirecto;

  if (navigator.share) {
    navigator.share({
      title: n.Nombre + " | Conkal Conecta",
      text: "Te comparto este negocio local en Conkal: " + n.Nombre,
      url: linkDirecto
    }).catch(() => {});
    return;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(linkDirecto).then(() => {
      alert("¡Enlace copiado! Ya puedes pegarlo en WhatsApp o Facebook:\n\n" + linkDirecto);
    }).catch(() => {
      window.open("https://wa.me" + encodeURIComponent(textoCompartir), "_blank");
    });
  } else {
    window.open("https://wa.me" + encodeURIComponent(textoCompartir), "_blank");
  }
}

function abrirDetalle(id) {
  const n = negocios.find(item => item.ID === id);
  if (!n) return;
  negocioActual = n;

  const inicial = String(n.Nombre || "N").charAt(0).toUpperCase();
  document.getElementById("detLogoCont").innerHTML = n.Logo && String(n.Logo).startsWith("data:image")
    ? '<img src="' + n.Logo + '" class="biz-logo" style="width:66px; height:66px;" alt="' + n.Nombre + '">'
    : '<div class="biz-logo-placeholder" style="width:66px; height:66px; font-size:1.55rem;">' + inicial + '</div>';

  document.getElementById("detCategoria").innerText = n.Categoria;
  document.getElementById("detNombre").innerText = n.Nombre;
  document.getElementById("detDescripcion").innerText = n.Descripcion;

  const ubicacionTexto = n.Ubicacion && String(n.Ubicacion).trim() !== "" ? n.Ubicacion : "Conkal, Yucatán";
  document.getElementById("detUbicacion").innerText = "📍 Ubicación: " + ubicacionTexto;

  const horEl = document.getElementById("detHorario");
  horEl.innerText = n.Horario ? "🕒 Horario: " + n.Horario : "";
  horEl.style.display = n.Horario ? "block" : "none";

  document.getElementById("detExtras").innerHTML = n.Extras
    ? String(n.Extras).split(",").map(t => '<span class="tag">' + t.trim() + '</span>').join("")
    : "";

  const waDirecto = crearLinkWhatsApp(n.WhatsApp, "Hola, vi *" + n.Nombre + "* en Conkal Conecta y me gustaría pedir informes.");

  let linksHtml = '<a href="' + waDirecto + '" target="_blank" rel="noopener" class="btn-wa-sm" style="padding:0.75rem 1rem;" onclick="registrarClic(\'' + n.ID + '\')">💬 Chat WhatsApp</a>';
  if (n.Maps && String(n.Maps).trim().startsWith("http")) {
    linksHtml += '<a href="' + n.Maps + '" target="_blank" rel="noopener" class="btn-maps-det">📍 Cómo llegar</a>';
  }
  if (n.Facebook) {
    linksHtml += '<a href="' + n.Facebook + '" target="_blank" rel="noopener" class="btn-fb">📘 Ver Facebook</a>';
  }
  linksHtml += '<button type="button" class="btn-share" onclick="compartirNegocio(\'' + n.ID + '\')">🔗 Compartir negocio</button>';
  document.getElementById("detLinks").innerHTML = linksHtml;

  renderResenasDetalle();
  document.getElementById("modalDetalle").classList.add("open");
}

function renderResenasDetalle() {
  const rating = calcularPromedioResenas(negocioActual.listaResenas);
  document.getElementById("detRatingResumen").innerHTML = rating
    ? '<span class="rating-pill">⭐ ' + rating.promedio + ' de 5 (' + rating.total + ' reseñas)</span>'
    : '<span style="font-size:0.8rem; color:var(--muted);">Sin reseñas aún</span>';

  const cont = document.getElementById("detListaResenas");
  if (negocioActual.listaResenas.length === 0) {
    cont.innerHTML = '<p style="font-size:0.88rem; color:var(--muted); margin-bottom:0.5rem;">Sé el primero en opinar sobre este negocio.</p>';
    return;
  }

  cont.innerHTML = negocioActual.listaResenas.map(r => {
    const estrellas = "★".repeat(r.estrellas || 5) + "☆".repeat(5 - (r.estrellas || 5));
    return '<div class="review-card">' +
      '<div class="review-top"><strong>' + r.autor + '</strong>' +
      '<span class="stars-txt">' + estrellas + '</span></div>' +
      '<p style="font-size:0.88rem; color:#374151;">' + r.comentario + '</p>' +
      '<span style="font-size:0.74rem; color:var(--muted);">' + (r.fecha || '') + '</span>' +
    '</div>';
  }).join("");
}

async function enviarResena(e) {
  e.preventDefault();
  if (!negocioActual) return;
  const btn = document.getElementById("btnEnviarResena");
  btn.disabled = true;
  btn.innerText = "Publicando...";

  const payload = {
    action: "review",
    id: negocioActual.ID,
    autor: document.getElementById("resenaAutor").value.trim(),
    estrellas: document.getElementById("resenaEstrellas").value,
    comentario: document.getElementById("resenaTexto").value.trim()
  };

  try {
    await fetch(API_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    document.getElementById("resenaAutor").value = "";
    document.getElementById("resenaTexto").value = "";
    alert("¡Gracias por compartir tu reseña!");
    setTimeout(() => cargarDatos(), 1200);
  } catch (err) {
    alert("Error al enviar la reseña.");
  } finally {
    btn.disabled = false;
    btn.innerText = "Publicar Reseña";
  }
}

function abrirModalRegistro() {
  document.getElementById("formNegocio").reset();
  document.getElementById("editId").value = "";
  quitarLogo();
  const btnGPS = document.getElementById("btnGPS");
  if (btnGPS) {
    btnGPS.disabled = false;
    btnGPS.innerText = "📍 Usar mi GPS";
  }
  document.getElementById("modalTitulo").innerText = "Registrar mi Negocio u Oficio";
  document.getElementById("grupoEstatus").style.display = "none";
  document.getElementById("btnGuardar").innerText = "Enviar Registro";
  document.getElementById("modalForm").classList.add("open");
}

function editarNegocio(id) {
  const n = negocios.find(item => item.ID === id);
  if (!n) return;
  document.getElementById("editId").value = n.ID;
  document.getElementById("nombre").value = n.Nombre;
  document.getElementById("categoria").value = n.Categoria;
  document.getElementById("descripcion").value = n.Descripcion;
  document.getElementById("whatsapp").value = n.WhatsApp;
  document.getElementById("ubicacion").value = n.Ubicacion || "";
  document.getElementById("maps").value = n.Maps || "";
  document.getElementById("facebook").value = n.Facebook || "";
  document.getElementById("horario").value = n.Horario || "";
  document.getElementById("estatus").value = n.Estatus;

  logoBase64 = n.Logo || "";
  if (logoBase64 && logoBase64.startsWith("data:image")) {
    document.getElementById("logoPreviewImg").src = logoBase64;
    document.getElementById("logoPreviewBox").style.display = "flex";
  } else {
    quitarLogo();
  }

  const extrasArr = String(n.Extras || "").split(",").map(s => s.trim());
  document.querySelectorAll('input[name="extras"]').forEach(cb => {
    cb.checked = extrasArr.includes(cb.value);
  });

  document.getElementById("modalTitulo").innerText = "Editar Negocio";
  document.getElementById("grupoEstatus").style.display = "block";
  document.getElementById("btnGuardar").innerText = "Guardar Cambios";
  document.getElementById("modalForm").classList.add("open");
}

async function enviarFormulario(e) {
  e.preventDefault();
  const btn = document.getElementById("btnGuardar");
  btn.disabled = true;
  btn.innerText = "Guardando...";

  const extras = Array.from(document.querySelectorAll('input[name="extras"]:checked'))
    .map(cb => cb.value).join(", ");

  const editId = document.getElementById("editId").value;
  const nombreNegocio = document.getElementById("nombre").value.trim();
  const catNegocio = document.getElementById("categoria").value;
  const waNegocio = document.getElementById("whatsapp").value.trim();
  const ubiNegocio = document.getElementById("ubicacion").value.trim();

  const payload = {
    action: editId ? "update" : "create",
    id: editId,
    pass: adminPass,
    nombre: nombreNegocio,
    categoria: catNegocio,
    descripcion: document.getElementById("descripcion").value.trim(),
    whatsapp: waNegocio,
    ubicacion: ubiNegocio,
    maps: document.getElementById("maps").value.trim(),
    facebook: document.getElementById("facebook").value.trim(),
    horario: document.getElementById("horario").value.trim(),
    extras,
    productos: "[]",
    logo: logoBase64,
    estatus: document.getElementById("estatus").value
  };

  try {
    await fetch(API_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    cerrarModal("modalForm");

    if (!editId) {
      const msgAviso = "Hola Admin, acabo de registrar mi negocio en *Conkal Conecta* para su aprobación:\n\n" +
        "🏪 *Negocio:* " + nombreNegocio + "\n" +
        "📂 *Categoría:* " + catNegocio + "\n" +
        "📍 *Ubicación:* " + ubiNegocio + "\n" +
        "📱 *WhatsApp:* " + waNegocio;
      document.getElementById("btnNotificarAdminWA").href = crearLinkWhatsApp(ADMIN_WHATSAPP, msgAviso);
      document.getElementById("modalAvisoAdmin").classList.add("open");
    }

    setTimeout(() => cargarDatos(), 1200);
  } catch (err) {
    alert("Hubo un error de red. Revisa tu conexión e intenta de nuevo.");
  } finally {
    btn.disabled = false;
    btn.innerText = editId ? "Guardar Cambios" : "Enviar Registro";
  }
}

function registrarClic(id) {
  fetch(API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "click", id })
  }).catch(() => {});
}

function toggleAdminLogin() {
  if (adminPass) {
    document.getElementById("adminPanel").style.display = "block";
    return;
  }
  const pass = prompt("Ingresa la contraseña de Administrador:");
  if (!pass) return;
  adminPass = pass;
  document.getElementById("adminPanel").style.display = "block";
  cargarDatos();
}

function cerrarAdmin() {
  adminPass = "";
  document.getElementById("adminPanel").style.display = "none";
  cargarDatos();
}

function renderAdmin() {
  const total = negocios.length;
  const activos = negocios.filter(n => n.Estatus === "Activo").length;
  const pendientes = negocios.filter(n => n.Estatus === "Pendiente").length;
  const clicks = negocios.reduce((acc, n) => acc + (Number(n.Clicks_WA) || 0), 0);

  document.getElementById("statTotal").innerText = total;
  document.getElementById("statActivos").innerText = activos;
  document.getElementById("statPendientes").innerText = pendientes;
  document.getElementById("statClicks").innerText = clicks;

  document.getElementById("tablaAdmin").innerHTML = negocios.map(n => {
    const msgPromo = "¡Hola! Qué tal, vimos tu negocio *" + n.Nombre + "* registrado en *Conkal Conecta* 🙌.\n\n" +
      "Te escribimos de *PechSoft* para invitarte a llevar tu negocio al siguiente nivel con tu propio *Menú Digital / Portal Web personalizado* con carrito de pedidos directo a tu WhatsApp, sin comisiones por venta.\n\n" +
      "¿Te gustaría que te enviemos una demo rápida de cómo se vería para *" + n.Nombre + "*?";
    const linkPechsoft = crearLinkWhatsApp(n.WhatsApp, msgPromo);
    const claseEstatus = n.Estatus === "Activo" ? "status-activo" : "status-pendiente";

    return '<tr>' +
      '<td><strong>' + n.Nombre + '</strong></td>' +
      '<td>' + n.Categoria + '</td>' +
      '<td>' + n.WhatsApp + '</td>' +
      '<td class="' + claseEstatus + '">' + n.Estatus + '</td>' +
      '<td>' + (n.Clicks_WA || 0) + '</td>' +
      '<td><div class="admin-actions">' +
        '<button type="button" class="btn-primary" style="padding:0.38rem 0.7rem; font-size:0.8rem;" onclick="editarNegocio(\'' + n.ID + '\')">✏️ Editar</button>' +
        '<a href="' + linkPechsoft + '" target="_blank" rel="noopener" class="btn-pechsoft">💼 Invitar PechSoft</a>' +
        '<button type="button" style="background:var(--danger); color:white; padding:0.38rem 0.7rem; font-size:0.8rem;" onclick="eliminarNegocio(\'' + n.ID + '\')">🗑️</button>' +
      '</div></td>' +
    '</tr>';
  }).join("");
}

async function eliminarNegocio(id) {
  if (!confirm("¿Seguro que deseas eliminar este registro?")) return;
  await fetch(API_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: "delete", id, pass: adminPass })
  });
  setTimeout(() => cargarDatos(), 1200);
}

function cerrarModal(id) {
  document.getElementById(id).classList.remove("open");
}

renderCategorias();
cargarDatos();
