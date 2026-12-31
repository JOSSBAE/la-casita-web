/* ==========================================
   LA CASITA
   Carrusel, catálogo, buscador, carrito y rutas.
   Existencias conectadas con data/catalogo.json
   + Estilo Mercado Libre / Sam's:
     ofertas, promos tiempo limitado, envío gratis,
     agotados al final con reacomodo automático.
   + Envío a domicilio opcional con dirección.
   ========================================== */
(function(){
  'use strict';

  var WA_NUMBER = '529831121228';
  var CART_KEY  = 'casita_cart_v1';
  var ZONA_KEY  = 'casita_zona';
  var ENVIO_ON_KEY = 'casita_envio_on';
  var DIR_KEY      = 'casita_direccion';

  var ENVIO_GRATIS_DESDE = 150;
  var ENVIO_COLONIA      = 10;
  var ENVIO_LEJANOS      = 15;

  /* Cargar catálogo */
  fetch('data/catalogo.json?t=' + Date.now())
    .then(function(r){
      if(!r.ok) throw new Error('Error HTTP ' + r.status);
      return r.json();
    })
    .then(function(d){
      window.CATEGORIES = d.categorias || [];
      window.PRODUCTS   = d.productos || [];
    })
    .catch(function(e){
      console.error('No se pudo cargar el catálogo:', e);
      window.CATEGORIES = window.CATEGORIES || [];
      window.PRODUCTS = window.PRODUCTS || [];
    })
    .then(function(){
      iniciar();
    });

  function iniciar(){

    var root = document.getElementById('casita-inicio');
    if(!root) return;

    var grid       = document.getElementById('cas-product-grid');
    var homeCats   = document.getElementById('cas-home-cats');
    var filterBar  = document.getElementById('cas-filter-bar');
    var catTitle   = document.getElementById('cas-cat-title');

    var carouselTrack = document.getElementById('cas-carousel-track');
    var carouselDots  = document.getElementById('cas-carousel-dots');

    var fab        = document.getElementById('cas-cart-fab');
    var countEl    = document.getElementById('cas-cart-count');
    var drawer     = document.getElementById('cas-cart');
    var overlay    = document.getElementById('cas-cart-overlay');
    var bodyEl     = document.getElementById('cas-cart-body');
    var totalEl    = document.getElementById('cas-cart-total');
    var headCount  = document.getElementById('cas-cart-head-count');
    var checkout   = document.getElementById('cas-checkout');
    var closeBtn   = document.getElementById('cas-cart-close');
    var clearBtn   = document.getElementById('cas-cart-clear');

    var CATEGORIES = window.CATEGORIES || [];
    var PRODUCTS = window.PRODUCTS || [];

    var cart = {};

    try {
      cart = JSON.parse(localStorage.getItem(CART_KEY)) || {};
    } catch(e){
      cart = {};
    }

    /* ------------------------------------------
       FUNCIONES GENERALES
       ------------------------------------------ */

    function save(){
      try {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
      } catch(e){}
    }

    function money(n){
      n = Math.round((Number(n) || 0) * 100) / 100;
      return '$' + n.toLocaleString('es-MX');
    }

    function esc(s){
      return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
        return {
          '&':'&amp;',
          '<':'&lt;',
          '>':'&gt;',
          '"':'&quot;',
          "'":'&#39;'
        }[c];
      });
    }

    function catName(id){
      for(var i = 0; i < CATEGORIES.length; i++){
        if(CATEGORIES[i].id === id) return CATEGORIES[i].name;
      }
      return '';
    }

    function getProduct(id){
      return PRODUCTS.find(function(p){
        return String(p.id) === String(id);
      }) || null;
    }

    function getStock(product){
      if(!product) return 0;
      var stock = Number(product.stock);
      if(!Number.isFinite(stock)) return 0;
      return Math.max(0, Math.floor(stock));
    }

    function isAvailable(product){
      return getStock(product) > 0;
    }

    function getCartQty(id){
      return cart[id] ? Number(cart[id].qty) || 0 : 0;
    }

    /* ------------------------------------------
       ENVÍO (opcional, con dirección)
       ------------------------------------------ */

    function getZona(){
      return localStorage.getItem(ZONA_KEY) || 'colonia';
    }

    function setZona(z){
      try { localStorage.setItem(ZONA_KEY, z); } catch(e){}
    }

    function getEnvioOn(){
      return localStorage.getItem(ENVIO_ON_KEY) === '1';
    }

    function setEnvioOn(v){
      try { localStorage.setItem(ENVIO_ON_KEY, v ? '1' : '0'); } catch(e){}
    }

    function getDireccion(){
      return localStorage.getItem(DIR_KEY) || '';
    }

    function setDireccion(v){
      try { localStorage.setItem(DIR_KEY, v); } catch(e){}
    }

    /* Calcula el envío solo si el cliente marcó envío a domicilio */
    function calcularEnvio(subtotal, zona, envioOn){
      if(!envioOn) return 0;
      if(subtotal >= ENVIO_GRATIS_DESDE) return 0;
      return zona === 'lejanos' ? ENVIO_LEJANOS : ENVIO_COLONIA;
    }

    /* ------------------------------------------
       CARRUSEL HERO
       ------------------------------------------ */

    var currentSlide = 0;
    var slideInterval;

    function renderCarousel(){
      if(!carouselTrack || !carouselDots) return;

      var slidesHTML = '';
      var dotsHTML = '';

      SLIDES.forEach(function(s, i){
        var isActive = i === 0 ? 'active' : '';
        var bgHTML = '';

        if(s.type === 'image'){
          bgHTML =
            '<img class="cas-slide-bg" src="' + esc(s.src) + '"' +
            ' srcset="' + esc(s.src.replace('.webp', '-800.webp')) +
            ' 800w, ' + esc(s.src) + ' 1600w" sizes="100vw"' +
            (i === 0 ? ' fetchpriority="high"' : ' loading="lazy"') +
            ' alt="" onerror="this.style.display=\'none\'">';
        } else if(s.type === 'video'){
          bgHTML =
            '<video class="cas-slide-bg" src="' + esc(s.src) +
            '" autoplay muted loop playsinline></video>';
        }

        slidesHTML +=
          '<div class="cas-slide ' + isActive + '" data-idx="' + i + '">' +
            bgHTML +
            '<div class="cas-slide-overlay"></div>' +
            '<div class="cas-slide-content">' +
              (s.kicker ? '<div class="cas-kicker">' + esc(s.kicker) + '</div>' : '') +
              (i === 0 ? '<h1>' : '<h2>') +
                esc(s.title) +
              (i === 0 ? '</h1>' : '</h2>') +
              '<p>' + esc(s.desc) + '</p>' +
              '<div class="cas-slide-btns">' +
                (s.btn1 ?
                  '<a href="' + esc(s.btn1Action) +
                  '" class="cas-btn-solid">' + esc(s.btn1) + '</a>' : '') +
                (s.btn2 ?
                  '<a href="' + esc(s.btn2Action) +
                  '" target="_blank" rel="noopener" class="cas-btn-outline">' +
                  esc(s.btn2) + '</a>' : '') +
              '</div>' +
            '</div>' +
          '</div>';

        dotsHTML +=
          '<button type="button" class="cas-dot ' +
          (i === 0 ? 'active' : '') +
          '" data-idx="' + i +
          '" aria-label="Ir al slide ' + (i + 1) + '"></button>';
      });

      carouselTrack.innerHTML = slidesHTML;
      carouselDots.innerHTML = dotsHTML;

      startSlideShow();
    }

    function goToSlide(idx){
      var slides = carouselTrack.querySelectorAll('.cas-slide');
      var dots = carouselDots.querySelectorAll('.cas-dot');

      if(!slides.length) return;

      slides.forEach(function(s){ s.classList.remove('active'); });
      dots.forEach(function(d){ d.classList.remove('active'); });

      if(slides[idx]) slides[idx].classList.add('active');
      if(dots[idx]) dots[idx].classList.add('active');

      currentSlide = idx;

      slides.forEach(function(s, i){
        var vid = s.querySelector('video');
        if(vid){
          if(i === idx) vid.play().catch(function(){});
          else vid.pause();
        }
      });
    }

    function nextSlide(){
      var next = currentSlide + 1;
      if(next >= SLIDES.length) next = 0;
      goToSlide(next);
    }

    function startSlideShow(){
      clearInterval(slideInterval);
      if(SLIDES.length > 1){
        slideInterval = setInterval(nextSlide, 8000);
      }
    }

    if(carouselDots){
      carouselDots.addEventListener('click', function(e){
        var dot = e.target.closest('.cas-dot');
        if(!dot) return;
        goToSlide(parseInt(dot.dataset.idx, 10));
        startSlideShow();
      });
    }

    var heroCarousel = document.getElementById('cas-carousel');

    if(heroCarousel){
      heroCarousel.addEventListener('mouseenter', function(){
        clearInterval(slideInterval);
      });
      heroCarousel.addEventListener('mouseleave', startSlideShow);
    }

    /* ------------------------------------------
       CATEGORÍAS
       ------------------------------------------ */

    function renderHomeCats(){
      if(!homeCats) return;
      homeCats.innerHTML = CATEGORIES.map(function(c){
        return '<a class="cas-cat" href="#/catalogo/' + esc(c.id) + '">' +
          '<span class="emoji">' + esc(c.emoji) + '</span>' +
          '<strong>' + esc(c.name) + '</strong>' +
        '</a>';
      }).join('');
    }

    function renderFilterBar(){
      if(!filterBar) return;
      filterBar.innerHTML =
        '<button type="button" class="cas-chip active" data-goto="all">📦 Todos</button>' +
        CATEGORIES.map(function(c){
          return '<button type="button" class="cas-chip" data-goto="' +
            esc(c.id) + '">' + esc(c.emoji) + ' ' +
            esc(c.name) + '</button>';
        }).join('');
    }

    function setActiveChip(target){
      if(!filterBar) return;
      filterBar.querySelectorAll('.cas-chip').forEach(function(chip){
        chip.classList.toggle('active', chip.dataset.goto === target);
      });
    }

    /* ------------------------------------------
       BADGES + TARJETAS
       ------------------------------------------ */

    function buildBadges(p, agotado){
      var badges = '';

      if(p.oferta){
        badges += '<span class="cas-badge oferta">🔥 OFERTA</span>';
      }
      if(p.descuento && p.descuento > 0){
        badges += '<span class="cas-badge oferta" style="left:auto;right:10px">-' + p.descuento + '%</span>';
      }
      if(!agotado && p.envio_gratis){
        badges += '<span class="cas-badge gratis" style="top:40px;left:10px">🚚 ENVÍO GRATIS</span>';
      }
      if(!agotado && p.stock !== undefined && p.stock > 0 && p.stock <= 3){
        badges += '<span class="cas-badge bajo" style="top:40px;left:10px">⚠️ ÚLTIMAS ' + p.stock + '</span>';
      }
      if(agotado){
        badges += '<span class="cas-badge-agotado">AGOTADO</span>';
      }

      return badges;
    }

    function productCard(p){
      var stock = getStock(p);
      var available = stock > 0;
      var agotado = !available;

      var img = p.img ?
        '<img src="' + esc(p.img) + '" alt="' + esc(p.name) +
        '" loading="lazy" onerror="this.remove()">' : '';

      var desc = Number(p.descuento) || 0;
      var oldPrice = desc > 0 ? Math.round((Number(p.price) || 0) / (1 - desc/100)) : null;

      var priceHTML =
        '<div class="cas-price">' + money(p.price) +
          (oldPrice ? '<span class="cas-price-old">' + money(oldPrice) + '</span>' : '') +
          (desc > 0 ? '<span class="cas-discount">-' + desc + '%</span>' : '') +
        '</div>';

      var statusHTML = available ?
        '<div class="cas-stock-status is-available">' +
          '<span>●</span> Disponible' +
        '</div>' +
        '<div class="cas-stock-quantity">Existencias: <strong>' +
          stock + '</strong> unidades</div>' :
        '<div class="cas-stock-status is-out">' +
          '<span>●</span> Agotado' +
        '</div>' +
        '<div class="cas-stock-quantity">Existencias: <strong>0</strong> unidades</div>';

      var addBtn =
        '<button type="button" class="cas-add"' + (available ? '' : ' disabled') + '>' +
          (available ? 'Agregar al carrito 🛒' : 'Producto agotado') +
        '</button>';

      var qtyBlock = agotado ? '' :
        '<div class="cas-card-qty">' +
          '<div class="cas-card-qty-group">' +
            '<button type="button" data-card-act="minus" aria-label="Quitar uno" disabled>−</button>' +
            '<span class="cas-card-count">0</span>' +
            '<button type="button" data-card-act="plus" aria-label="Agregar uno">+</button>' +
          '</div>' +
          '<button type="button" class="cas-card-gocart">Ver carrito →</button>' +
        '</div>';

      return '' +
        '<article class="cas-product' + (agotado ? ' is-agotado' : '') + '" data-id="' + esc(p.id) +
        '" data-name="' + esc(p.name) +
        '" data-price="' + (Number(p.price) || 0) +
        '" data-stock="' + stock + '">' +

          '<div class="cas-prod-art" style="position:relative">' +
            buildBadges(p, agotado) + img +
          '</div>' +

          '<div class="cas-prod-info">' +
            '<div class="cas-small">' + esc(catName(p.cat)) + '</div>' +
            '<h3>' + esc(p.name) + '</h3>' +
            priceHTML +
            statusHTML +
            addBtn +
            qtyBlock +
          '</div>' +
        '</article>';
    }

    function cardSeccion(p, opts){
      opts = opts || {};
      var stock = getStock(p);
      var agotado = stock <= 0;
      var desc = Number(p.descuento) || 0;
      var oldPrice = desc > 0 ? Math.round((Number(p.price) || 0) / (1 - desc/100)) : null;

      var img = p.img ?
        '<img src="' + esc(p.img) + '" alt="' + esc(p.name) +
        '" loading="lazy" onerror="this.remove()">' : '';

      return '' +
        '<article class="cas-product' + (agotado ? ' is-agotado' : '') +
        (p.oferta ? ' is-oferta' : '') +
        (p.envio_gratis ? ' is-gratis' : '') +
        '" data-id="' + esc(p.id) + '" data-name="' + esc(p.name) +
        '" data-price="' + (Number(p.price) || 0) + '" data-stock="' + stock + '"' +
        ' style="min-width:220px;max-width:220px;scroll-snap-align:start">' +

          '<div class="cas-prod-art" style="position:relative">' +
            buildBadges(p, agotado) + img +
          '</div>' +

          '<div class="cas-prod-info">' +
            '<div class="cas-small">' + esc(catName(p.cat)) + '</div>' +
            '<h3>' + esc(p.name) + '</h3>' +
            '<div class="cas-price">' + money(p.price) +
              (oldPrice ? '<span class="cas-price-old">' + money(oldPrice) + '</span>' : '') +
              (desc > 0 ? '<span class="cas-discount">-' + desc + '%</span>' : '') +
            '</div>' +
            '<button type="button" class="cas-add"' + (agotado ? ' disabled' : '') + '>' +
              (agotado ? 'Producto agotado' : 'Agregar al carrito 🛒') +
            '</button>' +
          '</div>' +
        '</article>';
    }

    /* ------------------------------------------
       CATÁLOGO (agotados al final estilo Sam's)
       ------------------------------------------ */

    function renderCatalog(filterCat){
      if(!grid) return;

      filterCat = filterCat || 'all';

      var catsToShow = filterCat === 'all' ?
        CATEGORIES :
        CATEGORIES.filter(function(c){ return c.id === filterCat; });

      var html = '';
      var totalDisp = 0, totalAgot = 0;

      catsToShow.forEach(function(c){
        var prods = PRODUCTS.filter(function(p){ return p.cat === c.id; });
        if(!prods.length) return;

        var disponibles = prods.filter(function(p){ return getStock(p) > 0; });
        var agotados    = prods.filter(function(p){ return getStock(p) <= 0; });

        var sortByName = function(a, b){
          return String(a.name).localeCompare(String(b.name), 'es', {sensitivity:'base'});
        };
        disponibles.sort(sortByName);
        agotados.sort(sortByName);

        totalDisp += disponibles.length;
        totalAgot += agotados.length;

        var cardsDisp = disponibles.map(productCard).join('');
        var cardsAgot = agotados.map(productCard).join('');

        html +=
          '<div class="cas-cat-section" id="cat-' + esc(c.id) +
          '" data-cat="' + esc(c.id) + '">' +

            '<h2><span class="cas-cat-emoji">' +
              esc(c.emoji) + '</span>' +
              esc(c.name) +
              ' <small>(' + disponibles.length + ' disponibles' +
              (agotados.length ? ' · ' + agotados.length + ' agotados' : '') + ')</small>' +
            '</h2>' +

            '<div class="cas-products">' +
              cardsDisp +
              (agotados.length ?
                '<div class="cas-agotados-divider">Agotados</div>' + cardsAgot
                : '') +
            '</div>' +

          '</div>';
      });

      if(!html){
        html =
          '<div class="cas-no-results">' +
            '<span>📦</span>' +
            '<p>No hay productos aquí todavía</p>' +
            '<small>Prueba otra categoría.</small>' +
          '</div>';
      }

      var statsHTML =
        '<div class="cas-stats-bar">' +
          '<span class="disp">✅ ' + totalDisp + ' disponibles</span>' +
          (totalAgot ? '<span class="agot">⛔ ' + totalAgot + ' agotados</span>' : '') +
        '</div>';

      grid.innerHTML = statsHTML + html;

      if(catTitle){
        if(filterCat === 'all'){
          catTitle.textContent = 'Catálogo completo';
        } else {
          var c = CATEGORIES.filter(function(x){ return x.id === filterCat; })[0];
          catTitle.textContent = c ? c.emoji + ' ' + c.name : 'Catálogo';
        }
      }

      syncCardQtys();
    }

    function syncCardQtys(){
      if(!grid) return;

      grid.querySelectorAll('.cas-product').forEach(function(card){
        var id = card.dataset.id;
        var product = getProduct(id);
        var stock = getStock(product);
        var q = getCartQty(id);

        var countSpan = card.querySelector('.cas-card-count');
        var minusBtn = card.querySelector('[data-card-act="minus"]');
        var plusBtn = card.querySelector('[data-card-act="plus"]');
        var addBtn = card.querySelector('.cas-add');

        if(countSpan) countSpan.textContent = q;
        if(minusBtn) minusBtn.disabled = q <= 0;
        if(plusBtn) plusBtn.disabled = stock <= 0 || q >= stock;

        if(addBtn){
          addBtn.disabled = stock <= 0 || q >= stock;
          addBtn.textContent = stock <= 0 ?
            'Producto agotado' :
            (q >= stock ? 'Máximo disponible en carrito' : 'Agregar al carrito 🛒');
        }

        card.dataset.stock = stock;
      });
    }

    /* ------------------------------------------
       SECCIONES HOME: ofertas, promos, envío gratis
       ------------------------------------------ */

    function renderHomeSections(){
      var disponibles = PRODUCTS.filter(function(p){ return getStock(p) > 0; });

      var ofertas = disponibles.filter(function(p){
        return p.oferta || (p.descuento && p.descuento > 0);
      });

      var promos = disponibles.filter(function(p){
        if(!p.promo_fin) return false;
        var t = new Date(p.promo_fin).getTime();
        return Number.isFinite(t) && t > Date.now();
      });

      var gratis = disponibles.filter(function(p){
        return p.envio_gratis || (Number(p.price) || 0) >= ENVIO_GRATIS_DESDE;
      });

      var oSec = document.getElementById('cas-ofertas-section');
      var oRow = document.getElementById('cas-ofertas-row');
      var oCnt = document.getElementById('cas-ofertas-count');
      if(ofertas.length && oSec && oRow){
        oSec.style.display = 'block';
        if(oCnt) oCnt.textContent = ' · ' + ofertas.length + ' productos en oferta';
        oRow.innerHTML = ofertas.slice(0, 12).map(cardSeccion).join('');
      }

      var pSec = document.getElementById('cas-promos-section');
      var pRow = document.getElementById('cas-promos-row');
      if(promos.length && pSec && pRow){
        pSec.style.display = 'block';
        pRow.innerHTML = promos.slice(0, 12).map(cardSeccion).join('');
      }

      var gSec = document.getElementById('cas-gratis-section');
      var gRow = document.getElementById('cas-gratis-row');
      if(gratis.length && gSec && gRow){
        gSec.style.display = 'block';
        gRow.innerHTML = gratis.slice(0, 12).map(function(p){
          return cardSeccion(p, {tagGratis:true});
        }).join('');
      }

      var flashBar = document.getElementById('cas-flash-bar');
      if(promos.length && flashBar){
        flashBar.style.display = 'flex';
        var fin = promos.reduce(function(min, p){
          var t = new Date(p.promo_fin).getTime();
          return t < min ? t : min;
        }, Infinity);
        iniciarCountdown(fin);
      }

      ['cas-ofertas-row','cas-promos-row','cas-gratis-row'].forEach(function(id){
        var row = document.getElementById(id);
        if(!row) return;
        row.addEventListener('click', function(e){
          var addBtn = e.target.closest('.cas-add');
          if(!addBtn) return;
          var card = addBtn.closest('.cas-product');
          if(!card) return;
          if(!addProduct(card, 1)) return;
          toast('✓ Agregado al carrito');
          addBtn.classList.add('is-added');
          addBtn.textContent = '✓ Agregado';
          setTimeout(function(){
            addBtn.classList.remove('is-added');
            addBtn.textContent = 'Agregar al carrito 🛒';
          }, 900);
        });
      });
    }

    var countdownTimer;
    function iniciarCountdown(finMs){
      clearInterval(countdownTimer);
      var el = document.getElementById('cas-countdown');
      if(!el) return;
      function tick(){
        var diff = finMs - Date.now();
        if(diff <= 0){
          el.textContent = '00:00:00';
          var bar = document.getElementById('cas-flash-bar');
          if(bar) bar.style.display = 'none';
          clearInterval(countdownTimer);
          return;
        }
        var h = String(Math.floor(diff / 3600000)).padStart(2,'0');
        var m = String(Math.floor((diff % 3600000) / 60000)).padStart(2,'0');
        var s = String(Math.floor((diff % 60000) / 1000)).padStart(2,'0');
        el.textContent = h + ':' + m + ':' + s;
      }
      tick();
      countdownTimer = setInterval(tick, 1000);
    }

    /* ------------------------------------------
       ROUTER
       ------------------------------------------ */

    var views = root.querySelectorAll('.cas-view');

    function showView(name){
      views.forEach(function(v){
        v.classList.toggle('active', v.dataset.view === name);
      });
    }

    function goToSection(id){
      var el = document.getElementById(id);
      if(!el) return;
      var view = el.closest('.cas-view');
      if(view && !view.classList.contains('active')){
        showView(view.dataset.view);
        history.replaceState(null, '', '#/' + view.dataset.view);
      }
      setTimeout(function(){
        el.scrollIntoView({behavior:'smooth', block:'start'});
      }, 50);
    }

    var pendingFilter = null;
    var suppressHashClear = false;

    function handleHash(){
      var hash = location.hash.replace(/^#\/?/, '');

      if(document.getElementById(hash)){
        goToSection(hash);
        return;
      }

      var parts = hash.split('/');
      var view = parts[0] || 'inicio';
      var cat = parts[1] || 'all';

      if(view === 'catalogo'){
        showView('catalogo');
        renderCatalog(cat);
        setActiveChip(cat);
        window.scrollTo({top:0, behavior:'smooth'});

        if(pendingFilter){
          var pf = pendingFilter;
          pendingFilter = null;
          applyFilterToGrid(pf.ql);
          if(input) input.value = pf.q;
        }
      } else {
        showView('inicio');
        window.scrollTo({top:0, behavior:'smooth'});
      }
    }

    window.addEventListener('hashchange', function(){
      if(suppressHashClear){
        suppressHashClear = false;
        return;
      }
      clearSearch();
      handleHash();
    });

    if(filterBar){
      filterBar.addEventListener('click', function(e){
        var chip = e.target.closest('.cas-chip');
        if(!chip) return;
        var target = chip.dataset.goto;
        var newHash = '#/catalogo' + (target === 'all' ? '' : '/' + target);
        if(location.hash === newHash){
          clearSearch();
          renderCatalog(target);
          setActiveChip(target);
          window.scrollTo({top:0, behavior:'smooth'});
        } else {
          location.hash = newHash;
        }
      });
    }

    root.querySelectorAll('[data-scroll-to]').forEach(function(a){
      a.addEventListener('click', function(e){
        e.preventDefault();
        goToSection(a.dataset.scrollTo);
      });
    });

    /* ------------------------------------------
       CARRITO
       ------------------------------------------ */

    function totals(){
      var qty = 0;
      var sum = 0;
      for(var id in cart){
        if(!Object.prototype.hasOwnProperty.call(cart, id)) continue;
        qty += cart[id].qty;
        sum += cart[id].qty * cart[id].price;
      }
      return {qty:qty, sum:sum};
    }

    function validateCart(){
      Object.keys(cart).forEach(function(id){
        var product = getProduct(id);
        if(!product){ delete cart[id]; return; }
        var stock = getStock(product);
        if(stock <= 0){ delete cart[id]; return; }

        cart[id].qty = Math.min(
          Math.max(1, Math.floor(Number(cart[id].qty) || 1)),
          stock
        );
        cart[id].name = product.name;
        cart[id].price = Number(product.price) || 0;
        cart[id].stock = stock;
        cart[id].img = product.img || '';
      });
    }

    function buildMessage(){
      validateCart();
      var lines = ['Hola La Casita 👋 Quiero hacer este pedido:'];
      for(var id in cart){
        if(!Object.prototype.hasOwnProperty.call(cart, id)) continue;
        var it = cart[id];
        lines.push('• ' + it.qty + 'x ' + it.name + ' — ' + money(it.qty * it.price));
      }
      var t = totals();
      var envioOn = getEnvioOn();
      var zona = getZona();
      var envio = calcularEnvio(t.sum, zona, envioOn);

      lines.push('');
      lines.push('Subtotal: ' + money(t.sum));

      if(envioOn){
        var zonaTxt = zona === 'lejanos' ? 'Fuera de la colonia' : 'Colonia Bicentenario';
        var dir = getDireccion().trim();
        lines.push('Envío a domicilio: SÍ');
        lines.push('Dirección: ' + (dir || '(no proporcionada)'));
        lines.push('Zona: ' + zonaTxt);
        lines.push('Costo envío: ' + (envio === 0 ? 'GRATIS 🚚' : money(envio)));
      } else {
        lines.push('Envío a domicilio: NO (recoger en tienda)');
      }

      lines.push('Total: ' + money(t.sum + envio));
      lines.push('');
      lines.push('¿Me confirman disponibilidad? 🙌');
      return lines.join('\n');
    }

    function renderCart(){
      validateCart();

      var t = totals();

      if(countEl){
        countEl.textContent = t.qty;
        countEl.classList.toggle('hide', t.qty === 0);
      }

      if(headCount){
        headCount.textContent = t.qty ? '(' + t.qty + ')' : '';
      }

      if(totalEl){
        totalEl.textContent = money(t.sum);
      }

      var ids = Object.keys(cart);

      if(!ids.length){
        bodyEl.innerHTML =
          '<div class="cas-cart-empty">' +
            '<span>🛒</span>' +
            '<p>Tu carrito está vacío</p>' +
            '<small>Agrega productos disponibles desde el catálogo.</small>' +
          '</div>';
      } else {
        bodyEl.innerHTML = ids.map(function(id){
          var it = cart[id];
          var stock = getStock(getProduct(id));
          var thumb =
            '<div class="cas-cart-thumb">' +
              (it.img ? '<img src="' + esc(it.img) + '" alt="" onerror="this.remove()">' : '') +
            '</div>';

          return '' +
            '<div class="cas-cart-item" data-id="' + esc(id) + '">' +
              thumb +
              '<div class="cas-cart-info">' +
                '<strong>' + esc(it.name) + '</strong>' +
                '<span class="cas-cart-unit">' + money(it.price) + ' c/u</span>' +
                '<small>Disponibles: ' + stock + ' unidades</small>' +
                '<div class="cas-qty">' +
                  '<button type="button" data-act="minus" aria-label="Quitar uno">−</button>' +
                  '<span>' + it.qty + '</span>' +
                  '<button type="button" data-act="plus" aria-label="Agregar uno"' +
                    (it.qty >= stock ? ' disabled' : '') + '>+</button>' +
                '</div>' +
              '</div>' +
              '<div class="cas-cart-right">' +
                '<span class="cas-line-total">' + money(it.qty * it.price) + '</span>' +
                '<button type="button" class="cas-remove" data-act="remove" aria-label="Eliminar">🗑</button>' +
              '</div>' +
            '</div>';
        }).join('');
      }

      /* Envío en el footer del carrito (con casilla + dirección + zona) */
      var foot = document.querySelector('.cas-cart-foot');
      if(foot){
        var oldInfo = foot.querySelector('.cas-shipping-info');
        if(oldInfo) oldInfo.remove();

        var envioOn = getEnvioOn();
        var zona = getZona();
        var dir = getDireccion();
        var envio = calcularEnvio(t.sum, zona, envioOn);
        var falta = ENVIO_GRATIS_DESDE - t.sum;

        if(t.qty > 0){
          var envioHTML =
            '<div class="cas-shipping-info">' +
              '<div class="row"><span>Subtotal</span><span>' + money(t.sum) + '</span></div>' +

              '<label class="cas-envio-check">' +
                '<input type="checkbox" id="cas-envio-on"' + (envioOn ? ' checked' : '') + '>' +
                ' <span>🚚 Envío a domicilio</span>' +
              '</label>' +

              '<div id="cas-envio-extra" style="' + (envioOn ? '' : 'display:none') + '">' +
                '<input type="text" id="cas-direccion" placeholder="Calle, número, colonia, referencias"' +
                  ' value="' + esc(dir) + '" autocomplete="street-address">' +
                '<select id="cas-zona-select">' +
                  '<option value="colonia"' + (zona === 'colonia' ? ' selected' : '') + '>Colonia Bicentenario ($10)</option>' +
                  '<option value="lejanos"' + (zona === 'lejanos' ? ' selected' : '') + '>Fuera de la colonia ($15)</option>' +
                '</select>' +
                '<div class="row" style="margin-top:6px"><span>Costo envío</span>' +
                  (envio === 0
                    ? '<span class="gratis">GRATIS 🚚</span>'
                    : '<span>' + money(envio) + '</span>') +
                '</div>' +
                (falta > 0
                  ? '<div style="margin-top:6px;color:#ff72bd;font-weight:700;font-size:12px">Te faltan ' + money(falta) + ' para envío GRATIS</div>'
                  : '') +
              '</div>' +
            '</div>';

          var totalRow = foot.querySelector('.cas-total-row');
          if(totalRow) totalRow.insertAdjacentHTML('afterend', envioHTML);
          else foot.insertAdjacentHTML('afterbegin', envioHTML);

          /* Total visible = subtotal + envío (si marcó envío) */
          var totalStrong = foot.querySelector('.cas-total-row strong');
          if(totalStrong){
            totalStrong.textContent = money(t.sum + envio);
          }

          /* Eventos de los controles nuevos */
          var chkEnvio = document.getElementById('cas-envio-on');
          if(chkEnvio){
            chkEnvio.addEventListener('change', function(){
              setEnvioOn(chkEnvio.checked);
              renderCart();
            });
          }

          var dirInput = document.getElementById('cas-direccion');
          if(dirInput){
            dirInput.addEventListener('input', function(){
              setDireccion(dirInput.value);
            });
          }

          var sel = document.getElementById('cas-zona-select');
          if(sel){
            sel.addEventListener('change', function(){
              setZona(sel.value);
              renderCart();
            });
          }
        }
      }

      if(t.qty){
        checkout.classList.remove('is-off');
        checkout.href = 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(buildMessage());
      } else {
        checkout.classList.add('is-off');
        checkout.href = '#';
      }

      save();
      syncCardQtys();
    }

    function openCart(){
      drawer.classList.add('open');
      overlay.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      drawer.inert = false;
      document.body.style.overflow = 'hidden';
    }

    function closeCart(){
      drawer.classList.remove('open');
      overlay.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      drawer.inert = true;
      document.body.style.overflow = '';
    }

    /* ------------------------------------------
       NOTIFICACIONES
       ------------------------------------------ */

    var toastEl = null;
    var toastTimer = null;

    function toast(msg){
      if(!toastEl){
        toastEl = document.createElement('div');
        toastEl.className = 'cas-toast';
        root.appendChild(toastEl);
      }
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function(){ toastEl.classList.remove('show'); }, 1800);
    }

    /* ------------------------------------------
       AGREGAR PRODUCTOS
       ------------------------------------------ */

    function addProduct(card, qty){
      var id = card.dataset.id;
      var product = getProduct(id);
      if(!product){ toast('Producto no encontrado'); return false; }

      var stock = getStock(product);
      var currentQty = getCartQty(id);

      if(stock <= 0){ toast('Este producto está agotado'); return false; }
      if(currentQty + qty > stock){
        toast('Solo hay ' + stock + ' unidades disponibles');
        return false;
      }

      if(cart[id]){
        cart[id].qty += qty;
      } else {
        var imgEl = card.querySelector('.cas-prod-art img');
        cart[id] = {
          name: product.name,
          price: Number(product.price) || 0,
          img: imgEl ? imgEl.src : '',
          qty: qty,
          stock: stock
        };
      }

      renderCart();
      return true;
    }

    if(grid){
      grid.addEventListener('click', function(e){
        var addBtn = e.target.closest('.cas-add');
        if(addBtn){
          var card = addBtn.closest('.cas-product');
          if(!card) return;
          if(!addProduct(card, 1)) return;
          toast('✓ Agregado al carrito');
          addBtn.classList.add('is-added');
          addBtn.textContent = '✓ Agregado';
          setTimeout(function(){
            syncCardQtys();
            addBtn.classList.remove('is-added');
          }, 900);
          return;
        }

        var qtyBtn = e.target.closest('[data-card-act]');
        if(qtyBtn){
          var c2 = qtyBtn.closest('.cas-product');
          if(!c2) return;
          var id = c2.dataset.id;
          var act = qtyBtn.dataset.cardAct;
          var product = getProduct(id);
          var stock = getStock(product);

          if(act === 'plus'){
            if(getCartQty(id) >= stock){
              toast('Ya alcanzaste las existencias disponibles');
              return;
            }
            if(cart[id]){ cart[id].qty++; renderCart(); }
            else { addProduct(c2, 1); }
          } else if(act === 'minus'){
            if(cart[id]){
              cart[id].qty--;
              if(cart[id].qty <= 0) delete cart[id];
              renderCart();
            }
          }
          return;
        }

        var goBtn = e.target.closest('.cas-card-gocart');
        if(goBtn){ openCart(); return; }
      });
    }

    /* ------------------------------------------
       CONTROLES DENTRO DEL CARRITO
       ------------------------------------------ */

    if(bodyEl){
      bodyEl.addEventListener('click', function(e){
        var btn = e.target.closest('[data-act]');
        if(!btn) return;
        var row = btn.closest('.cas-cart-item');
        if(!row) return;
        var id = row.dataset.id;
        var act = btn.dataset.act;
        if(!cart[id]) return;

        if(act === 'plus'){
          var product = getProduct(id);
          var stock = getStock(product);
          if(cart[id].qty >= stock){
            toast('No hay más existencias disponibles');
            return;
          }
          cart[id].qty++;
        } else if(act === 'minus'){
          cart[id].qty--;
          if(cart[id].qty <= 0) delete cart[id];
        } else if(act === 'remove'){
          delete cart[id];
        }
        renderCart();
      });
    }

    if(fab) fab.addEventListener('click', openCart);
    if(closeBtn) closeBtn.addEventListener('click', closeCart);
    if(overlay) overlay.addEventListener('click', closeCart);

    document.addEventListener('keydown', function(e){
      if(e.key === 'Escape' && drawer && drawer.classList.contains('open')){
        closeCart();
      }
    });

    if(clearBtn){
      clearBtn.addEventListener('click', function(){
        if(!Object.keys(cart).length) return;
        if(confirm('¿Vaciar el carrito?')){
          cart = {};
          renderCart();
          toast('Carrito vaciado');
        }
      });
    }

    if(checkout){
      checkout.addEventListener('click', function(e){
        validateCart();
        if(Object.keys(cart).length === 0){
          e.preventDefault();
          renderCart();
          toast('Tu carrito está vacío');
          return;
        }
        // Si marcó envío a domicilio, exigir dirección
        if(getEnvioOn()){
          var dir = getDireccion().trim();
          if(dir.length < 5){
            e.preventDefault();
            toast('Escribe tu dirección de envío 📍');
            var dirInput = document.getElementById('cas-direccion');
            if(dirInput) dirInput.focus();
            return;
          }
        }
        setTimeout(function(){
          cart = {};
          renderCart();
          closeCart();
          toast('✓ Pedido enviado. ¡Gracias!');
        }, 500);
      });
    }

    /* ------------------------------------------
       BUSCADOR LIVE
       ------------------------------------------ */

    var form       = document.getElementById('cas-search-form');
    var input      = document.getElementById('cas-search-input');
    var resultsBox = document.getElementById('cas-search-results');
    var searchWrap = document.getElementById('cas-search-wrap');

    var searchActiveIdx = -1;
    var searchResults = [];
    var searchQuery = '';
    var searchDebounce;
    var userNavigated = false;

    function clearSearchResults(){
      if(!resultsBox) return;
      resultsBox.innerHTML = '';
      resultsBox.classList.remove('open');
      searchResults = [];
      searchActiveIdx = -1;
      searchQuery = '';
      userNavigated = false;
    }

    function clearSearch(){
      if(input) input.value = '';
      clearSearchResults();
    }

    function highlightMatch(text, q){
      if(!q) return esc(text);
      var idx = text.toLocaleLowerCase('es').indexOf(q.toLocaleLowerCase('es'));
      if(idx === -1) return esc(text);
      return esc(text.slice(0, idx)) +
        '<span class="cas-search-highlight">' +
        esc(text.slice(idx, idx + q.length)) +
        '</span>' +
        esc(text.slice(idx + q.length));
    }

    function performLiveSearch(q){
      if(!resultsBox) return;
      q = (q || '').trim();
      if(!q){ clearSearchResults(); return; }

      searchQuery = q;
      var ql = q.toLocaleLowerCase('es');
      var matches = PRODUCTS.filter(function(p){
        return String(p.name).toLocaleLowerCase('es').indexOf(ql) !== -1;
      });

      if(!matches.length){
        searchResults = [];
        searchActiveIdx = -1;
        resultsBox.innerHTML =
          '<div class="cas-search-empty">' +
            '🔍 Sin resultados para <strong>"' + esc(q) + '"</strong>' +
            '<br><span style="font-size:11px;opacity:.7">Prueba con otra palabra</span>' +
          '</div>';
        resultsBox.classList.add('open');
        return;
      }

      searchResults = matches.slice(0, 8);
      searchActiveIdx = 0;
      userNavigated = false;

      var itemsHTML = searchResults.map(function(p, i){
        var thumb = p.img ? '<img src="' + esc(p.img) + '" alt="" onerror="this.remove()">' : '';
        var stock = getStock(p);
        var availabilityHTML = stock > 0 ?
          '<div class="cas-search-stock is-available">● Disponible · ' + stock + ' unidades</div>' :
          '<div class="cas-search-stock is-out">● Agotado</div>';

        return '' +
          '<div class="cas-search-item" data-idx="' + i +
          '" data-pid="' + esc(p.id) + '" role="option">' +
            '<div class="cas-search-thumb">' + thumb + '</div>' +
            '<div class="cas-search-info">' +
              '<div class="cas-search-name">' + highlightMatch(p.name, q) + '</div>' +
              '<div class="cas-search-cat">' + esc(catName(p.cat)) + '</div>' +
              availabilityHTML +
            '</div>' +
            '<div class="cas-search-price">' + money(p.price) + '</div>' +
          '</div>';
      }).join('');

      var seeAllHTML = matches.length > searchResults.length ?
        '<div class="cas-search-seeall" data-seeall="1">' +
          'Ver todos los resultados (' + matches.length + ') →' +
        '</div>' : '';

      resultsBox.innerHTML = itemsHTML + seeAllHTML;
      resultsBox.classList.add('open');
      updateSearchActive();
    }

    function updateSearchActive(){
      if(!resultsBox) return;
      var items = resultsBox.querySelectorAll('.cas-search-item');
      items.forEach(function(el, i){
        el.classList.toggle('active', i === searchActiveIdx);
      });
      var active = items[searchActiveIdx];
      if(active && active.scrollIntoView) active.scrollIntoView({block:'nearest'});
    }

    function selectSearchResult(pid){
      var product = getProduct(pid);
      if(!product) return;
      var targetHash = '#/catalogo/' + product.cat;
      clearSearch();
      if(location.hash === targetHash){
        renderCatalog(product.cat);
        setActiveChip(product.cat);
        highlightProductInGrid(pid);
      } else {
        location.hash = targetHash;
        setTimeout(function(){ highlightProductInGrid(pid); }, 150);
        setTimeout(function(){ highlightProductInGrid(pid); }, 400);
      }
    }

    function highlightProductInGrid(pid){
      if(!grid) return;
      var card = grid.querySelector('.cas-product[data-id="' + pid + '"]');
      if(!card) return;
      card.scrollIntoView({behavior:'smooth', block:'center'});
      card.style.transition = 'box-shadow .3s, transform .3s';
      card.style.boxShadow = '0 0 0 2px #ff4eaa, 0 0 30px #ff4eaa';
      card.style.transform = 'translateY(-3px)';
      setTimeout(function(){
        card.style.boxShadow = '';
        card.style.transform = '';
      }, 2000);
    }

    function applyFilterToGrid(q){
      if(!grid) return;
      q = (q || '').toLocaleLowerCase('es');
      var oldNR = grid.querySelector('.cas-no-results');
      if(oldNR) oldNR.remove();

      if(!q){
        grid.querySelectorAll('.cas-product').forEach(function(c){ c.style.display = ''; });
        grid.querySelectorAll('.cas-cat-section').forEach(function(s){ s.style.display = ''; });
        return;
      }

      var anyGlobal = false;
      grid.querySelectorAll('.cas-cat-section').forEach(function(sec){
        var anyVisible = false;
        sec.querySelectorAll('.cas-product').forEach(function(card){
          var name = (card.getAttribute('data-name') || '').toLocaleLowerCase('es');
          var match = name.indexOf(q) !== -1;
          card.style.display = match ? '' : 'none';
          if(match) anyVisible = true;
        });
        sec.style.display = anyVisible ? '' : 'none';
        if(anyVisible) anyGlobal = true;
      });

      if(!anyGlobal){
        var nr = document.createElement('div');
        nr.className = 'cas-no-results';
        nr.innerHTML =
          '<span>🔍</span>' +
          '<p>Sin resultados para "' + esc(q) + '"</p>' +
          '<small>Prueba con otra palabra o cambia de categoría.</small>';
        grid.appendChild(nr);
      }
      window.scrollTo({top:0, behavior:'smooth'});
    }

    function filterByQuery(q){
      if(!q) return;
      q = q.trim();
      var ql = q.toLocaleLowerCase('es');
      clearSearchResults();
      if(location.hash === '#/catalogo'){
        applyFilterToGrid(ql);
        if(input) input.value = q;
      } else {
        pendingFilter = {q:q, ql:ql};
        suppressHashClear = true;
        location.hash = '#/catalogo';
      }
    }

    /* Eventos del buscador */

    if(input && resultsBox){
      input.addEventListener('input', function(){
        clearTimeout(searchDebounce);
        var q = input.value;
        if(!q.trim()){
          if(grid){
            grid.querySelectorAll('.cas-product').forEach(function(c){ c.style.display = ''; });
            grid.querySelectorAll('.cas-cat-section').forEach(function(s){ s.style.display = ''; });
            var oldNR = grid.querySelector('.cas-no-results');
            if(oldNR) oldNR.remove();
          }
          clearSearchResults();
          return;
        }
        searchDebounce = setTimeout(function(){ performLiveSearch(q); }, 120);
      });

      input.addEventListener('focus', function(){
        if(input.value.trim()) performLiveSearch(input.value);
      });

      input.addEventListener('keydown', function(e){
        if(e.key === 'Escape'){ clearSearch(); input.blur(); return; }
        if(!resultsBox.classList.contains('open')) return;
        if(e.key === 'ArrowDown'){
          e.preventDefault();
          if(!searchResults.length) return;
          userNavigated = true;
          searchActiveIdx = (searchActiveIdx + 1) % searchResults.length;
          updateSearchActive();
        } else if(e.key === 'ArrowUp'){
          e.preventDefault();
          if(!searchResults.length) return;
          userNavigated = true;
          searchActiveIdx = (searchActiveIdx - 1 + searchResults.length) % searchResults.length;
          updateSearchActive();
        } else if(e.key === 'Enter'){
          if(userNavigated && searchActiveIdx >= 0 && searchResults[searchActiveIdx]){
            e.preventDefault();
            selectSearchResult(searchResults[searchActiveIdx].id);
          }
        }
      });
    }

    if(resultsBox){
      resultsBox.addEventListener('mousedown', function(e){
        var item = e.target.closest('.cas-search-item');
        if(item){
          e.preventDefault();
          e.stopPropagation();
          selectSearchResult(item.dataset.pid);
          return;
        }
        var seeAll = e.target.closest('[data-seeall]');
        if(seeAll){
          e.preventDefault();
          e.stopPropagation();
          filterByQuery(searchQuery);
          return;
        }
      });
    }

    document.addEventListener('mousedown', function(e){
      if(!searchWrap) return;
      if(!searchWrap.contains(e.target)){
        clearSearch();
      }
    });

    if(form){
      form.addEventListener('submit', function(e){
        e.preventDefault();
        var q = input ? input.value.trim() : '';
        if(!q){ clearSearchResults(); return; }
        filterByQuery(q);
      });
    }

    /* ------------------------------------------
       MAPA DE GOOGLE
       ------------------------------------------ */

    var mapFacade = document.getElementById('cas-map-facade');

    if(mapFacade){
      var loadMap = function(){
        if(!mapFacade.parentNode) return;
        var f = document.createElement('iframe');
        f.className = 'cas-visit-map';
        f.title = 'Mapa de ubicación de La Casita en Chetumal';
        f.src = 'https://www.google.com/maps?q=MiniAbarrotes+La+Casita,+Calle+Aruba,+Bicentenario,+77086+Chetumal,+Q.R.&output=embed';
        f.referrerPolicy = 'no-referrer-when-downgrade';
        f.allowFullscreen = true;
        mapFacade.replaceWith(f);
      };
      mapFacade.addEventListener('click', loadMap);
      if('IntersectionObserver' in window){
        var mapObs = new IntersectionObserver(function(entries){
          if(entries[0].isIntersecting){
            mapObs.disconnect();
            loadMap();
          }
        });
        mapObs.observe(mapFacade);
      }
    }

    /* ------------------------------------------
       ARRANQUE
       ------------------------------------------ */

    renderCarousel();
    renderHomeCats();
    renderFilterBar();
    renderHomeSections();
    renderCart();
    handleHash();

    /* ------------------------------------------
       PUENTE PARA CHATBOT
       ------------------------------------------ */

    window.CASITA = {
      addById: function(id){
        var p = getProduct(id);
        if(!p) return false;
        var stock = getStock(p);
        var currentQty = getCartQty(id);
        if(stock <= 0) return false;
        if(currentQty >= stock) return false;
        if(cart[id]){ cart[id].qty++; }
        else {
          cart[id] = {
            name: p.name,
            price: Number(p.price) || 0,
            img: p.img || '',
            qty: 1,
            stock: stock
          };
        }
        renderCart();
        return true;
      },
      totals: totals,
      openCart: openCart,
      checkoutUrl: function(){
        validateCart();
        if(!Object.keys(cart).length) return '#';
        return checkout.href;
      }
    };

  } // fin de iniciar()

})();
