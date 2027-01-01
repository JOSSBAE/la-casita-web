
/* =========================================================
   LA CASITA
   Catálogo, carrusel, buscador, carrito, promociones y rutas.
   
   Catálogo: data/catalogo.json
   Orden: disponibles primero, agotados al final.
   Buscador: nombre, código de barras, ID y categoría.
   Envíos: opcional, con dirección y zona.
   WhatsApp: confirmación del pedido.
   Chatbot: window.CASITA
   ========================================================= */

(function(){
  'use strict';

  /* =========================================================
     1. CONFIGURACIÓN
     ========================================================= */

  var WA_NUMBER = '529831121228';

  var CART_KEY = 'casita_cart_v1';
  var ZONA_KEY = 'casita_zona';
  var ENVIO_ON_KEY = 'casita_envio_on';
  var DIR_KEY = 'casita_direccion';

  var ENVIO_GRATIS_DESDE = 150;
  var ENVIO_COLONIA = 10;
  var ENVIO_LEJANOS = 15;

  var CATEGORIES = [];
  var PRODUCTS = [];

  /* =========================================================
     2. CARGA DEL CATÁLOGO
     ========================================================= */

  fetch('data/catalogo.json?t=' + Date.now())
    .then(function(response){
      if(!response.ok){
        throw new Error('Error HTTP ' + response.status);
      }
      return response.json();
    })
    .then(function(data){

      CATEGORIES = Array.isArray(data.categorias)
        ? data.categorias
        : [];

      PRODUCTS = Array.isArray(data.productos)
        ? data.productos
        : [];

      window.CATEGORIES = CATEGORIES;
      window.PRODUCTS = PRODUCTS;

    })
    .catch(function(error){

      console.error('No se pudo cargar el catálogo:', error);

      CATEGORIES = Array.isArray(window.CATEGORIES)
        ? window.CATEGORIES
        : [];

      PRODUCTS = Array.isArray(window.PRODUCTS)
        ? window.PRODUCTS
        : [];

    })
    .finally(function(){
      iniciar();
    });

  /* =========================================================
     3. INICIO
     ========================================================= */

  function iniciar(){

    var root = document.getElementById('casita-inicio');

    if(!root){
      console.warn('No se encontró #casita-inicio');
      return;
    }

    var grid = document.getElementById('cas-product-grid');
    var homeCats = document.getElementById('cas-home-cats');
    var filterBar = document.getElementById('cas-filter-bar');
    var catTitle = document.getElementById('cas-cat-title');

    var carouselTrack = document.getElementById('cas-carousel-track');
    var carouselDots = document.getElementById('cas-carousel-dots');

    var fab = document.getElementById('cas-cart-fab');
    var countEl = document.getElementById('cas-cart-count');
    var drawer = document.getElementById('cas-cart');
    var overlay = document.getElementById('cas-cart-overlay');
    var bodyEl = document.getElementById('cas-cart-body');
    var totalEl = document.getElementById('cas-cart-total');
    var headCount = document.getElementById('cas-cart-head-count');

    var checkout = document.getElementById('cas-checkout');
    var closeBtn = document.getElementById('cas-cart-close');
    var clearBtn = document.getElementById('cas-cart-clear');

    var form = document.getElementById('cas-search-form');
    var input = document.getElementById('cas-search-input');
    var resultsBox = document.getElementById('cas-search-results');
    var searchWrap = document.getElementById('cas-search-wrap');

    var cart = {};

    try {
      var savedCart = JSON.parse(localStorage.getItem(CART_KEY));
      cart = savedCart && typeof savedCart === 'object'
        ? savedCart
        : {};
    } catch(error){
      cart = {};
    }

    /* =========================================================
       4. FUNCIONES GENERALES
       ========================================================= */

    function save(){
      try {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
      } catch(error){
        console.warn('No se pudo guardar el carrito:', error);
      }
    }

    function money(value){

      var number = Math.round(
        (Number(value) || 0) * 100
      ) / 100;

      return '$' + number.toLocaleString('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    }

    function esc(value){

      return String(value == null ? '' : value)
        .replace(/[&<>"']/g, function(character){

          return {
            '&':'&amp;',
            '<':'&lt;',
            '>':'&gt;',
            '"':'&quot;',
            "'":'&#39;'
          }[character];

        });

    }

    function normalize(value){

      return String(value == null ? '' : value)
        .toLocaleLowerCase('es')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();

    }

    function catName(id){

      var category = CATEGORIES.find(function(category){
        return String(category.id) === String(id);
      });

      return category ? category.name : '';

    }

    function getProduct(id){

      return PRODUCTS.find(function(product){
        return String(product.id) === String(id);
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

      if(!cart[id]) return 0;

      return Math.max(
        0,
        Math.floor(Number(cart[id].qty) || 0)
      );

    }

    /* =========================================================
       5. ORDEN AUTOMÁTICO DE PRODUCTOS
       Disponibles primero.
       Agotados al final.
       Orden alfabético dentro de cada grupo.
       ========================================================= */

    function ordenarProductos(products){

      return products.slice().sort(function(a, b){

        var stockA = getStock(a);
        var stockB = getStock(b);

        var agotadoA = stockA <= 0 ? 1 : 0;
        var agotadoB = stockB <= 0 ? 1 : 0;

        // Los disponibles siempre aparecen primero.
        if(agotadoA !== agotadoB){
          return agotadoA - agotadoB;
        }

        // Orden alfabético español.
        return String(a.name || '').localeCompare(
          String(b.name || ''),
          'es',
          {
            sensitivity: 'base',
            numeric: true
          }
        );

      });

    }

    /* =========================================================
       6. ENVÍO A DOMICILIO
       ========================================================= */

    function getZona(){

      try {
        return localStorage.getItem(ZONA_KEY) || 'colonia';
      } catch(error){
        return 'colonia';
      }

    }

    function setZona(zone){

      try {
        localStorage.setItem(ZONA_KEY, zone);
      } catch(error){}

    }

    function getEnvioOn(){

      try {
        return localStorage.getItem(ENVIO_ON_KEY) === '1';
      } catch(error){
        return false;
      }

    }

    function setEnvioOn(value){

      try {
        localStorage.setItem(
          ENVIO_ON_KEY,
          value ? '1' : '0'
        );
      } catch(error){}

    }

    function getDireccion(){

      try {
        return localStorage.getItem(DIR_KEY) || '';
      } catch(error){
        return '';
      }

    }

    function setDireccion(value){

      try {
        localStorage.setItem(DIR_KEY, value);
      } catch(error){}

    }

    function calcularEnvio(subtotal, zone, envioOn){

      if(!envioOn) return 0;

      if(subtotal >= ENVIO_GRATIS_DESDE) return 0;

      return zone === 'lejanos'
        ? ENVIO_LEJANOS
        : ENVIO_COLONIA;

    }

    /* =========================================================
       7. CARRUSEL HERO
       ========================================================= */

    var SLIDES = Array.isArray(window.SLIDES)
      ? window.SLIDES
      : (
          typeof SLIDES !== 'undefined' && Array.isArray(SLIDES)
            ? SLIDES
            : []
        );

    var currentSlide = 0;
    var slideInterval = null;

    function renderCarousel(){

      if(!carouselTrack || !carouselDots) return;

      if(!SLIDES.length){
        carouselTrack.innerHTML = '';
        carouselDots.innerHTML = '';
        return;
      }

      var slidesHTML = '';
      var dotsHTML = '';

      SLIDES.forEach(function(slide, index){

        var active = index === 0 ? 'active' : '';
        var bgHTML = '';

        if(slide.type === 'image'){

          var src = String(slide.src || '');

          bgHTML =
            '<img class="cas-slide-bg"' +
            ' src="' + esc(src) + '"' +
            (src.indexOf('.webp') !== -1
              ? ' srcset="' +
                esc(src.replace('.webp', '-800.webp')) +
                ' 800w, ' + esc(src) + ' 1600w" sizes="100vw"'
              : '') +
            (index === 0 ? ' fetchpriority="high"' : ' loading="lazy"') +
            ' alt="" onerror="this.style.display=\'none\'">';

        } else if(slide.type === 'video'){

          bgHTML =
            '<video class="cas-slide-bg"' +
            ' src="' + esc(slide.src) + '"' +
            ' autoplay muted loop playsinline></video>';

        }

        slidesHTML +=
          '<div class="cas-slide ' + active + '" data-idx="' +
            index + '">' +

            bgHTML +

            '<div class="cas-slide-overlay"></div>' +

            '<div class="cas-slide-content">' +

              (slide.kicker
                ? '<div class="cas-kicker">' +
                    esc(slide.kicker) +
                  '</div>'
                : '') +

              (index === 0 ? '<h1>' : '<h2>') +
                esc(slide.title || '') +
              (index === 0 ? '</h1>' : '</h2>') +

              '<p>' + esc(slide.desc || '') + '</p>' +

              '<div class="cas-slide-btns">' +

                (slide.btn1
                  ? '<a href="' + esc(slide.btn1Action || '#') +
                    '" class="cas-btn-solid">' +
                    esc(slide.btn1) +
                    '</a>'
                  : '') +

                (slide.btn2
                  ? '<a href="' + esc(slide.btn2Action || '#') +
                    '" target="_blank" rel="noopener"' +
                    ' class="cas-btn-outline">' +
                    esc(slide.btn2) +
                    '</a>'
                  : '') +

              '</div>' +

            '</div>' +

          '</div>';

        dotsHTML +=
          '<button type="button" class="cas-dot ' +
          active + '" data-idx="' + index +
          '" aria-label="Ir al slide ' + (index + 1) +
          '"></button>';

      });

      carouselTrack.innerHTML = slidesHTML;
      carouselDots.innerHTML = dotsHTML;

      currentSlide = 0;

      startSlideShow();

    }

    function goToSlide(index){

      if(!carouselTrack || !carouselDots) return;

      var slides = carouselTrack.querySelectorAll('.cas-slide');
      var dots = carouselDots.querySelectorAll('.cas-dot');

      if(!slides.length) return;

      if(index < 0 || index >= slides.length) return;

      slides.forEach(function(slide){
        slide.classList.remove('active');
      });

      dots.forEach(function(dot){
        dot.classList.remove('active');
      });

      if(slides[index]) slides[index].classList.add('active');
      if(dots[index]) dots[index].classList.add('active');

      currentSlide = index;

      slides.forEach(function(slide, i){

        var video = slide.querySelector('video');

        if(!video) return;

        if(i === index){
          var promise = video.play();
          if(promise && promise.catch){
            promise.catch(function(){});
          }
        } else {
          video.pause();
        }

      });

    }

    function nextSlide(){

      if(!SLIDES.length) return;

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

      carouselDots.addEventListener('click', function(event){

        var dot = event.target.closest('.cas-dot');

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

    /* =========================================================
       8. CATEGORÍAS
       ========================================================= */

    function renderHomeCats(){

      if(!homeCats) return;

      homeCats.innerHTML = CATEGORIES.map(function(category){

        return '' +
          '<a class="cas-cat" href="#/catalogo/' +
            encodeURIComponent(category.id) + '">' +

            '<span class="emoji">' +
              esc(category.emoji) +
            '</span>' +

            '<strong>' +
              esc(category.name) +
            '</strong>' +

          '</a>';

      }).join('');

    }

    function renderFilterBar(){

      if(!filterBar) return;

      filterBar.innerHTML =
        '<button type="button" class="cas-chip active"' +
        ' data-goto="all">📦 Todos</button>' +

        CATEGORIES.map(function(category){

          return '' +
            '<button type="button" class="cas-chip"' +
            ' data-goto="' + esc(category.id) + '">' +

            esc(category.emoji) + ' ' +
            esc(category.name) +

            '</button>';

        }).join('');

    }

    function setActiveChip(target){

      if(!filterBar) return;

      filterBar.querySelectorAll('.cas-chip').forEach(function(chip){

        chip.classList.toggle(
          'active',
          chip.dataset.goto === target
        );

      });

    }

    /* =========================================================
       9. BADGES Y TARJETAS DE PRODUCTOS
       ========================================================= */

    function buildBadges(product, agotado){

      var badges = '';

      var descuento = Math.min(
        99,
        Math.max(0, Number(product.descuento) || 0)
      );

      if(product.oferta){
        badges +=
          '<span class="cas-badge oferta">🔥 OFERTA</span>';
      }

      if(descuento > 0){

        badges +=
          '<span class="cas-badge oferta"' +
          ' style="left:auto;right:10px">' +
          '-' + descuento + '%' +
          '</span>';

      }

      if(!agotado && product.envio_gratis){

        badges +=
          '<span class="cas-badge gratis"' +
          ' style="top:40px;left:10px">' +
          '🚚 ENVÍO GRATIS' +
          '</span>';

      }

      var stock = getStock(product);

      if(!agotado && stock <= 3){

        badges +=
          '<span class="cas-badge bajo"' +
          ' style="top:40px;left:10px">' +
          '⚠️ ÚLTIMAS ' + stock +
          '</span>';

      }

      if(agotado){

        badges +=
          '<span class="cas-badge-agotado">AGOTADO</span>';

      }

      return badges;

    }

    function getOldPrice(product){

      var price = Number(product.price) || 0;

      var discount = Math.min(
        99,
        Math.max(0, Number(product.descuento) || 0)
      );

      if(discount <= 0 || price <= 0) return null;

      return price / (1 - discount / 100);

    }

    function productCard(product){

      var stock = getStock(product);
      var available = stock > 0;
      var agotado = !available;

      var image = product.img
        ? '<img src="' + esc(product.img) +
          '" alt="' + esc(product.name) +
          '" loading="lazy" onerror="this.remove()">'
        : '';

      var oldPrice = getOldPrice(product);
      var discount = Math.min(
        99,
        Math.max(0, Number(product.descuento) || 0)
      );

      var priceHTML =
        '<div class="cas-price">' +
          money(product.price) +

          (oldPrice
            ? '<span class="cas-price-old">' +
                money(oldPrice) +
              '</span>'
            : '') +

          (discount > 0
            ? '<span class="cas-discount">-' +
                discount + '%</span>'
            : '') +

        '</div>';

      var statusHTML = available
        ? '<div class="cas-stock-status is-available">' +
            '<span>●</span> Disponible' +
          '</div>' +
          '<div class="cas-stock-quantity">' +
            'Existencias: <strong>' + stock +
            '</strong> unidades' +
          '</div>'
        : '<div class="cas-stock-status is-out">' +
            '<span>●</span> Agotado' +
          '</div>' +
          '<div class="cas-stock-quantity">' +
            'Existencias: <strong>0</strong> unidades' +
          '</div>';

      var addButton =
        '<button type="button" class="cas-add"' +
        (available ? '' : ' disabled') + '>' +

          (available
            ? 'Agregar al carrito 🛒'
            : 'Producto agotado') +

        '</button>';

      var qtyBlock = agotado
        ? ''
        : '<div class="cas-card-qty">' +

            '<div class="cas-card-qty-group">' +

              '<button type="button"' +
              ' data-card-act="minus"' +
              ' aria-label="Quitar uno" disabled>−</button>' +

              '<span class="cas-card-count">0</span>' +

              '<button type="button"' +
              ' data-card-act="plus"' +
              ' aria-label="Agregar uno">+</button>' +

            '</div>' +

            '<button type="button" class="cas-card-gocart">' +
              'Ver carrito →' +
            '</button>' +

          '</div>';

      return '' +

        '<article class="cas-product' +
          (agotado ? ' is-agotado' : '') +
        '"' +

        ' data-id="' + esc(product.id) + '"' +
        ' data-name="' + esc(product.name) + '"' +
        ' data-barcode="' + esc(product.barcode || '') + '"' +
        ' data-cat="' + esc(product.cat || '') + '"' +
        ' data-price="' + (Number(product.price) || 0) + '"' +
        ' data-stock="' + stock + '">' +

          '<div class="cas-prod-art" style="position:relative">' +
            buildBadges(product, agotado) +
            image +
          '</div>' +

          '<div class="cas-prod-info">' +

            '<div class="cas-small">' +
              esc(catName(product.cat)) +
            '</div>' +

            '<h3>' + esc(product.name) + '</h3>' +

            priceHTML +
            statusHTML +
            addButton +
            qtyBlock +

          '</div>' +

        '</article>';

    }

    function cardSeccion(product){

      var stock = getStock(product);
      var agotado = stock <= 0;

      var oldPrice = getOldPrice(product);
      var discount = Math.min(
        99,
        Math.max(0, Number(product.descuento) || 0)
      );

      var image = product.img
        ? '<img src="' + esc(product.img) +
          '" alt="' + esc(product.name) +
          '" loading="lazy" onerror="this.remove()">'
        : '';

      return '' +

        '<article class="cas-product' +
          (agotado ? ' is-agotado' : '') +
          (product.oferta ? ' is-oferta' : '') +
          (product.envio_gratis ? ' is-gratis' : '') +
        '"' +

        ' data-id="' + esc(product.id) + '"' +
        ' data-name="' + esc(product.name) + '"' +
        ' data-barcode="' + esc(product.barcode || '') + '"' +
        ' data-cat="' + esc(product.cat || '') + '"' +
        ' data-price="' + (Number(product.price) || 0) + '"' +
        ' data-stock="' + stock + '"' +

        ' style="min-width:220px;max-width:220px;scroll-snap-align:start">' +

          '<div class="cas-prod-art" style="position:relative">' +
            buildBadges(product, agotado) +
            image +
          '</div>' +

          '<div class="cas-prod-info">' +

            '<div class="cas-small">' +
              esc(catName(product.cat)) +
            '</div>' +

            '<h3>' + esc(product.name) + '</h3>' +

            '<div class="cas-price">' +

              money(product.price) +

              (oldPrice
                ? '<span class="cas-price-old">' +
                    money(oldPrice) +
                  '</span>'
                : '') +

              (discount > 0
                ? '<span class="cas-discount">-' +
                    discount + '%</span>'
                : '') +

            '</div>' +

            '<button type="button" class="cas-add"' +
              (agotado ? ' disabled' : '') + '>' +

              (agotado
                ? 'Producto agotado'
                : 'Agregar al carrito 🛒') +

            '</button>' +

          '</div>' +

        '</article>';

    }

    /* =========================================================
       10. CATÁLOGO PRINCIPAL
       ========================================================= */

    function renderCatalog(filterCat){

      if(!grid) return;

      filterCat = filterCat || 'all';

      var categoriesToShow = filterCat === 'all'
        ? CATEGORIES
        : CATEGORIES.filter(function(category){
            return category.id === filterCat;
          });

      var html = '';

      var totalAvailable = 0;
      var totalOut = 0;

      categoriesToShow.forEach(function(category){

        var products = PRODUCTS.filter(function(product){
          return product.cat === category.id;
        });

        if(!products.length) return;

        // Orden automático de esta categoría.
        var ordered = ordenarProductos(products);

        var available = ordered.filter(function(product){
          return isAvailable(product);
        });

        var out = ordered.filter(function(product){
          return !isAvailable(product);
        });

        totalAvailable += available.length;
        totalOut += out.length;

        html +=

          '<div class="cas-cat-section"' +
          ' id="cat-' + esc(category.id) + '"' +
          ' data-cat="' + esc(category.id) + '">' +

            '<h2>' +

              '<span class="cas-cat-emoji">' +
                esc(category.emoji) +
              '</span>' +

              esc(category.name) +

              ' <small>(' +
                available.length + ' disponibles' +

                (out.length
                  ? ' · ' + out.length + ' agotados'
                  : '') +

              ')</small>' +

            '</h2>' +

            '<div class="cas-products">' +

              available.map(productCard).join('') +

              (out.length
                ? '<div class="cas-agotados-divider">' +
                    'Productos agotados' +
                  '</div>' +
                  out.map(productCard).join('')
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

          '<span class="disp">✅ ' +
            totalAvailable + ' disponibles' +
          '</span>' +

          (totalOut
            ? '<span class="agot">⛔ ' +
                totalOut + ' agotados' +
              '</span>'
            : '') +

        '</div>';

      grid.innerHTML = statsHTML + html;

      if(catTitle){

        if(filterCat === 'all'){

          catTitle.textContent = 'Catálogo completo';

        } else {

          var selectedCategory = CATEGORIES.find(function(category){
            return category.id === filterCat;
          });

          catTitle.textContent = selectedCategory
            ? selectedCategory.emoji + ' ' + selectedCategory.name
            : 'Catálogo';

        }

      }

      syncCardQtys();

    }

    /* =========================================================
       11. ACTUALIZAR CANTIDADES EN TARJETAS
       ========================================================= */

    function syncCardQtys(){

      if(!grid) return;

      grid.querySelectorAll('.cas-product').forEach(function(card){

        var id = card.dataset.id;
        var product = getProduct(id);

        var stock = getStock(product);
        var quantity = getCartQty(id);

        var countSpan = card.querySelector('.cas-card-count');
        var minusButton = card.querySelector('[data-card-act="minus"]');
        var plusButton = card.querySelector('[data-card-act="plus"]');
        var addButton = card.querySelector('.cas-add');

        if(countSpan){
          countSpan.textContent = quantity;
        }

        if(minusButton){
          minusButton.disabled = quantity <= 0;
        }

        if(plusButton){
          plusButton.disabled = stock <= 0 || quantity >= stock;
        }

        if(addButton){

          addButton.disabled = stock <= 0 || quantity >= stock;

          addButton.textContent = stock <= 0
            ? 'Producto agotado'
            : (
                quantity >= stock
                  ? 'Máximo disponible en carrito'
                  : 'Agregar al carrito 🛒'
              );

        }

        card.dataset.stock = stock;

      });

    }

    /* =========================================================
       12. SECCIONES DE INICIO
       Ofertas, promociones y envío gratis.
       ========================================================= */

    function renderHomeSections(){

      var available = PRODUCTS.filter(function(product){
        return isAvailable(product);
      });

      var offers = ordenarProductos(
        available.filter(function(product){
          return product.oferta || Number(product.descuento) > 0;
        })
      );

      var promotions = ordenarProductos(
        available.filter(function(product){

          if(!product.promo_fin) return false;

          var time = new Date(product.promo_fin).getTime();

          return Number.isFinite(time) && time > Date.now();

        })
      );

      var freeShipping = ordenarProductos(
        available.filter(function(product){
          return product.envio_gratis === true;
        })
      );

      var offersSection = document.getElementById('cas-ofertas-section');
      var offersRow = document.getElementById('cas-ofertas-row');
      var offersCount = document.getElementById('cas-ofertas-count');

      if(offersSection && offersRow){

        offersSection.style.display = offers.length ? 'block' : 'none';

        if(offersCount){
          offersCount.textContent = offers.length
            ? ' · ' + offers.length + ' productos en oferta'
            : '';
        }

        offersRow.innerHTML = offers
          .slice(0, 12)
          .map(cardSeccion)
          .join('');

      }

      var promotionsSection = document.getElementById('cas-promos-section');
      var promotionsRow = document.getElementById('cas-promos-row');

      if(promotionsSection && promotionsRow){

        promotionsSection.style.display =
          promotions.length ? 'block' : 'none';

        promotionsRow.innerHTML = promotions
          .slice(0, 12)
          .map(cardSeccion)
          .join('');

      }

      var freeSection = document.getElementById('cas-gratis-section');
      var freeRow = document.getElementById('cas-gratis-row');

      if(freeSection && freeRow){

        freeSection.style.display =
          freeShipping.length ? 'block' : 'none';

        freeRow.innerHTML = freeShipping
          .slice(0, 12)
          .map(cardSeccion)
          .join('');

      }

      var flashBar = document.getElementById('cas-flash-bar');

      if(flashBar){

        flashBar.style.display =
          promotions.length ? 'flex' : 'none';

        if(promotions.length){

          var endTime = promotions.reduce(function(min, product){

            var time = new Date(product.promo_fin).getTime();

            return time < min ? time : min;

          }, Infinity);

          iniciarCountdown(endTime);

        }

      }

      [
        'cas-ofertas-row',
        'cas-promos-row',
        'cas-gratis-row'
      ].forEach(function(id){

        var row = document.getElementById(id);

        if(!row) return;

        // Evitar registrar el mismo evento varias veces.
        if(row.dataset.casBound === '1') return;

        row.dataset.casBound = '1';

        row.addEventListener('click', function(event){

          var addButton = event.target.closest('.cas-add');

          if(!addButton) return;

          var card = addButton.closest('.cas-product');

          if(!card) return;

          if(!addProduct(card, 1)) return;

          toast('✓ Agregado al carrito');

          addButton.classList.add('is-added');
          addButton.textContent = '✓ Agregado';

          setTimeout(function(){

            addButton.classList.remove('is-added');

            var product = getProduct(card.dataset.id);

            if(product){
              addButton.textContent =
                getCartQty(product.id) >= getStock(product)
                  ? 'Máximo disponible en carrito'
                  : 'Agregar al carrito 🛒';
            }

          }, 900);

        });

      });

    }

    /* =========================================================
       13. CUENTA REGRESIVA DE PROMOCIONES
       ========================================================= */

    var countdownTimer = null;

    function iniciarCountdown(endTime){

      clearInterval(countdownTimer);

      var element = document.getElementById('cas-countdown');

      if(!element) return;

      function tick(){

        var difference = endTime - Date.now();

        if(difference <= 0){

          element.textContent = '00:00:00';

          var bar = document.getElementById('cas-flash-bar');

          if(bar) bar.style.display = 'none';

          clearInterval(countdownTimer);

          return;

        }

        var hours = String(
          Math.floor(difference / 3600000)
        ).padStart(2, '0');

        var minutes = String(
          Math.floor((difference % 3600000) / 60000)
        ).padStart(2, '0');

        var seconds = String(
          Math.floor((difference % 60000) / 1000)
        ).padStart(2, '0');

        element.textContent =
          hours + ':' + minutes + ':' + seconds;

      }

      tick();

      countdownTimer = setInterval(tick, 1000);

    }

    /* =========================================================
       14. ROUTER Y NAVEGACIÓN
       ========================================================= */

    var views = root.querySelectorAll('.cas-view');

    function showView(name){

      views.forEach(function(view){

        view.classList.toggle(
          'active',
          view.dataset.view === name
        );

      });

    }

    function goToSection(id){

      var element = document.getElementById(id);

      if(!element) return;

      var view = element.closest('.cas-view');

      if(view && !view.classList.contains('active')){

        showView(view.dataset.view);

        history.replaceState(
          null,
          '',
          '#/' + view.dataset.view
        );

      }

      setTimeout(function(){

        element.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });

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
      var category = parts[1] || 'all';

      if(view === 'catalogo'){

        showView('catalogo');

        renderCatalog(category);

        setActiveChip(category);

        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });

        if(pendingFilter){

          var filter = pendingFilter;

          pendingFilter = null;

          applyFilterToGrid(filter.ql);

          if(input) input.value = filter.q;

        }

      } else {

        showView('inicio');

        window.scrollTo({
          top: 0,
          behavior: 'smooth'
        });

      }

    }

    window.addEventListener('hashchange', function(){

      if(suppressHashClear){

        suppressHashClear = false;

        handleHash();

        return;

      }

      clearSearch();

      handleHash();

    });

    if(filterBar){

      filterBar.addEventListener('click', function(event){

        var chip = event.target.closest('.cas-chip');

        if(!chip) return;

        var target = chip.dataset.goto;

        var newHash = '#/catalogo' +
          (target === 'all' ? '' : '/' + encodeURIComponent(target));

        if(location.hash === newHash){

          clearSearch();

          renderCatalog(target);

          setActiveChip(target);

          window.scrollTo({
            top: 0,
            behavior: 'smooth'
          });

        } else {

          location.hash = newHash;

        }

      });

    }

    root.querySelectorAll('[data-scroll-to]').forEach(function(element){

      element.addEventListener('click', function(event){

        event.preventDefault();

        goToSection(element.dataset.scrollTo);

      });

    });

    /* =========================================================
       15. CARRITO: TOTALES Y VALIDACIÓN
       ========================================================= */

    function totals(){

      var quantity = 0;
      var subtotal = 0;

      Object.keys(cart).forEach(function(id){

        var item = cart[id];

        if(!item) return;

        var qty = Math.max(
          0,
          Math.floor(Number(item.qty) || 0)
        );

        var price = Math.max(
          0,
          Number(item.price) || 0
        );

        quantity += qty;
        subtotal += qty * price;

      });

      return {
        qty: quantity,
        sum: Math.round(subtotal * 100) / 100
      };

    }

    function validateCart(){

      Object.keys(cart).forEach(function(id){

        var product = getProduct(id);

        if(!product){

          delete cart[id];

          return;

        }

        var stock = getStock(product);

        if(stock <= 0){

          delete cart[id];

          return;

        }

        var quantity = Math.floor(
          Number(cart[id].qty) || 1
        );

        cart[id].qty = Math.min(
          Math.max(1, quantity),
          stock
        );

        cart[id].name = product.name;
        cart[id].price = Math.max(
          0,
          Number(product.price) || 0
        );

        cart[id].stock = stock;
        cart[id].img = product.img || '';

      });

    }

    /* =========================================================
       16. MENSAJE DE WHATSAPP
       ========================================================= */

    function buildMessage(){

      validateCart();

      var lines = [
        'Hola La Casita 👋 Quiero hacer este pedido:'
      ];

      Object.keys(cart).forEach(function(id){

        var item = cart[id];

        lines.push(
          '• ' + item.qty + 'x ' +
          item.name + ' — ' +
          money(item.qty * item.price)
        );

      });

      var totalsData = totals();

      var envioOn = getEnvioOn();
      var zone = getZona();

      var shipping = calcularEnvio(
        totalsData.sum,
        zone,
        envioOn
      );

      lines.push('');
      lines.push('Subtotal: ' + money(totalsData.sum));

      if(envioOn){

        var zoneText = zone === 'lejanos'
          ? 'Fuera de la colonia'
          : 'Colonia Bicentenario';

        var address = getDireccion().trim();

        lines.push('Envío a domicilio: SÍ');

        lines.push(
          'Dirección: ' +
          (address || '(no proporcionada)')
        );

        lines.push('Zona: ' + zoneText);

        lines.push(
          'Costo envío: ' +
          (shipping === 0
            ? 'GRATIS 🚚'
            : money(shipping))
        );

      } else {

        lines.push(
          'Envío a domicilio: NO (recoger en tienda)'
        );

      }

      lines.push(
        'Total: ' + money(totalsData.sum + shipping)
      );

      lines.push('');
      lines.push('¿Me confirman disponibilidad? 🙌');

      return lines.join('\n');

    }

    /* =========================================================
       17. RENDERIZAR CARRITO
       ========================================================= */

    function renderCart(){

      validateCart();

      var totalsData = totals();

      if(countEl){

        countEl.textContent = totalsData.qty;

        countEl.classList.toggle(
          'hide',
          totalsData.qty === 0
        );

      }

      if(headCount){

        headCount.textContent = totalsData.qty
          ? '(' + totalsData.qty + ')'
          : '';

      }

      if(totalEl){
        totalEl.textContent = money(totalsData.sum);
      }

      var ids = Object.keys(cart);

      if(bodyEl){

        if(!ids.length){

          bodyEl.innerHTML =
            '<div class="cas-cart-empty">' +
              '<span>🛒</span>' +
              '<p>Tu carrito está vacío</p>' +
              '<small>Agrega productos disponibles desde el catálogo.</small>' +
            '</div>';

        } else {

          bodyEl.innerHTML = ids.map(function(id){

            var item = cart[id];
            var stock = getStock(getProduct(id));

            var thumb =
              '<div class="cas-cart-thumb">' +

                (item.img
                  ? '<img src="' + esc(item.img) +
                    '" alt="" onerror="this.remove()">'
                  : '') +

              '</div>';

            return '' +

              '<div class="cas-cart-item" data-id="' +
                esc(id) + '">' +

                thumb +

                '<div class="cas-cart-info">' +

                  '<strong>' +
                    esc(item.name) +
                  '</strong>' +

                  '<span class="cas-cart-unit">' +
                    money(item.price) + ' c/u' +
                  '</span>' +

                  '<small>Disponibles: ' +
                    stock + ' unidades' +
                  '</small>' +

                  '<div class="cas-qty">' +

                    '<button type="button"' +
                    ' data-act="minus"' +
                    ' aria-label="Quitar uno">−</button>' +

                    '<span>' + item.qty + '</span>' +

                    '<button type="button"' +
                    ' data-act="plus"' +
                    ' aria-label="Agregar uno"' +
                    (item.qty >= stock ? ' disabled' : '') +
                    '>+</button>' +

                  '</div>' +

                '</div>' +

                '<div class="cas-cart-right">' +

                  '<span class="cas-line-total">' +
                    money(item.qty * item.price) +
                  '</span>' +

                  '<button type="button"' +
                  ' class="cas-remove"' +
                  ' data-act="remove"' +
                  ' aria-label="Eliminar">🗑</button>' +

                '</div>' +

              '</div>';

          }).join('');

        }

      }

      /* =======================================================
         18. INFORMACIÓN DE ENVÍO
         ======================================================= */

      var footer = document.querySelector('.cas-cart-foot');

      if(footer){

        var oldInfo = footer.querySelector('.cas-shipping-info');

        if(oldInfo) oldInfo.remove();

        var envioOn = getEnvioOn();
        var zone = getZona();
        var address = getDireccion();

        var shipping = calcularEnvio(
          totalsData.sum,
          zone,
          envioOn
        );

        var falta = Math.max(
          0,
          ENVIO_GRATIS_DESDE - totalsData.sum
        );

        if(totalsData.qty > 0){

          var shippingHTML =

            '<div class="cas-shipping-info">' +

              '<div class="row">' +
                '<span>Subtotal</span>' +
                '<span>' + money(totalsData.sum) + '</span>' +
              '</div>' +

              '<label class="cas-envio-check">' +

                '<input type="checkbox"' +
                ' id="cas-envio-on"' +
                (envioOn ? ' checked' : '') +
                '>' +

                ' <span>🚚 Envío a domicilio</span>' +

              '</label>' +

              '<div id="cas-envio-extra"' +
                ' style="' + (envioOn ? '' : 'display:none') + '">' +

                '<input type="text"' +
                ' id="cas-direccion"' +
                ' placeholder="Calle, número, colonia, referencias"' +
                ' value="' + esc(address) + '"' +
                ' autocomplete="street-address">' +

                '<select id="cas-zona-select">' +

                  '<option value="colonia"' +
                    (zone === 'colonia' ? ' selected' : '') +
                    '>Colonia Bicentenario ($10)</option>' +

                  '<option value="lejanos"' +
                    (zone === 'lejanos' ? ' selected' : '') +
                    '>Fuera de la colonia ($15)</option>' +

                '</select>' +

                '<div class="row" style="margin-top:6px">' +

                  '<span>Costo envío</span>' +

                  (shipping === 0
                    ? '<span class="gratis">GRATIS 🚚</span>'
                    : '<span>' + money(shipping) + '</span>') +

                '</div>' +

                (falta > 0
                  ? '<div style="margin-top:6px;color:#ff72bd;' +
                    'font-weight:700;font-size:12px">' +
                    'Te faltan ' + money(falta) +
                    ' para envío GRATIS</div>'
                  : '') +

              '</div>' +

            '</div>';

          var totalRow = footer.querySelector('.cas-total-row');

          if(totalRow){

            totalRow.insertAdjacentHTML(
              'afterend',
              shippingHTML
            );

          } else {

            footer.insertAdjacentHTML(
              'afterbegin',
              shippingHTML
            );

          }

          var totalStrong = footer.querySelector(
            '.cas-total-row strong'
          );

          if(totalStrong){

            totalStrong.textContent = money(
              totalsData.sum + shipping
            );

          }

          var shippingCheckbox = document.getElementById(
            'cas-envio-on'
          );

          if(shippingCheckbox){

            shippingCheckbox.addEventListener('change', function(){

              setEnvioOn(shippingCheckbox.checked);

              renderCart();

            });

          }

          var addressInput = document.getElementById(
            'cas-direccion'
          );

          if(addressInput){

            addressInput.addEventListener('input', function(){

              setDireccion(addressInput.value);

            });

          }

          var zoneSelect = document.getElementById(
            'cas-zona-select'
          );

          if(zoneSelect){

            zoneSelect.addEventListener('change', function(){

              setZona(zoneSelect.value);

              renderCart();

            });

          }

        }

      }

      /* =======================================================
         19. ENLACE DE CHECKOUT
         ======================================================= */

      if(checkout){

        if(totalsData.qty > 0){

          checkout.classList.remove('is-off');

          checkout.href =
            'https://wa.me/' +
            WA_NUMBER +
            '?text=' +
            encodeURIComponent(buildMessage());

        } else {

          checkout.classList.add('is-off');
          checkout.href = '#';

        }

      }

      save();

      syncCardQtys();

    }

    /* =========================================================
       20. ABRIR Y CERRAR CARRITO
       ========================================================= */

    function openCart(){

      if(!drawer || !overlay) return;

      drawer.classList.add('open');
      overlay.classList.add('open');

      drawer.setAttribute('aria-hidden', 'false');

      drawer.inert = false;

      document.body.style.overflow = 'hidden';

    }

    function closeCart(){

      if(!drawer || !overlay) return;

      drawer.classList.remove('open');
      overlay.classList.remove('open');

      drawer.setAttribute('aria-hidden', 'true');

      drawer.inert = true;

      document.body.style.overflow = '';

    }

    /* =========================================================
       21. NOTIFICACIONES
       ========================================================= */

    var toastEl = null;
    var toastTimer = null;

    function toast(message){

      if(!toastEl){

        toastEl = document.createElement('div');

        toastEl.className = 'cas-toast';

        root.appendChild(toastEl);

      }

      toastEl.textContent = message;

      toastEl.classList.add('show');

      clearTimeout(toastTimer);

      toastTimer = setTimeout(function(){

        toastEl.classList.remove('show');

      }, 1800);

    }

    /* =========================================================
       22. AGREGAR PRODUCTOS
       ========================================================= */

    function addProduct(card, quantity){

      if(!card) return false;

      var id = card.dataset.id;

      var product = getProduct(id);

      if(!product){

        toast('Producto no encontrado');

        return false;

      }

      var stock = getStock(product);
      var currentQty = getCartQty(id);

      quantity = Math.max(
        1,
        Math.floor(Number(quantity) || 1)
      );

      if(stock <= 0){

        toast('Este producto está agotado');

        return false;

      }

      if(currentQty + quantity > stock){

        toast('Solo hay ' + stock + ' unidades disponibles');

        return false;

      }

      if(cart[id]){

        cart[id].qty += quantity;

      } else {

        var image = card.querySelector('.cas-prod-art img');

        cart[id] = {

          name: product.name,

          price: Number(product.price) || 0,

          img: image
            ? image.src
            : (product.img || ''),

          qty: quantity,

          stock: stock

        };

      }

      renderCart();

      return true;

    }

    /* =========================================================
       23. EVENTOS DEL CATÁLOGO
       ========================================================= */

    if(grid){

      grid.addEventListener('click', function(event){

        var addButton = event.target.closest('.cas-add');

        if(addButton){

          var card = addButton.closest('.cas-product');

          if(!card) return;

          if(!addProduct(card, 1)) return;

          toast('✓ Agregado al carrito');

          addButton.classList.add('is-added');

          setTimeout(function(){

            syncCardQtys();

            addButton.classList.remove('is-added');

          }, 900);

          return;

        }

        var quantityButton = event.target.closest('[data-card-act]');

        if(quantityButton){

          var productCardElement = quantityButton.closest(
            '.cas-product'
          );

          if(!productCardElement) return;

          var id = productCardElement.dataset.id;
          var action = quantityButton.dataset.cardAct;

          var product = getProduct(id);
          var stock = getStock(product);

          if(action === 'plus'){

            if(getCartQty(id) >= stock){

              toast('Ya alcanzaste las existencias disponibles');

              return;

            }

            if(cart[id]){

              cart[id].qty++;

              renderCart();

            } else {

              addProduct(productCardElement, 1);

            }

          } else if(action === 'minus'){

            if(cart[id]){

              cart[id].qty--;

              if(cart[id].qty <= 0){
                delete cart[id];
              }

              renderCart();

            }

          }

          return;

        }

        var goButton = event.target.closest('.cas-card-gocart');

        if(goButton){

          openCart();

          return;

        }

      });

    }

    /* =========================================================
       24. EVENTOS DENTRO DEL CARRITO
       ========================================================= */

    if(bodyEl){

      bodyEl.addEventListener('click', function(event){

        var button = event.target.closest('[data-act]');

        if(!button) return;

        var row = button.closest('.cas-cart-item');

        if(!row) return;

        var id = row.dataset.id;
        var action = button.dataset.act;

        if(!cart[id]) return;

        if(action === 'plus'){

          var product = getProduct(id);
          var stock = getStock(product);

          if(cart[id].qty >= stock){

            toast('No hay más existencias disponibles');

            return;

          }

          cart[id].qty++;

        } else if(action === 'minus'){

          cart[id].qty--;

          if(cart[id].qty <= 0){
            delete cart[id];
          }

        } else if(action === 'remove'){

          delete cart[id];

        }

        renderCart();

      });

    }

    if(fab){
      fab.addEventListener('click', openCart);
    }

    if(closeBtn){
      closeBtn.addEventListener('click', closeCart);
    }

    if(overlay){
      overlay.addEventListener('click', closeCart);
    }

    document.addEventListener('keydown', function(event){

      if(
        event.key === 'Escape' &&
        drawer &&
        drawer.classList.contains('open')
      ){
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

    /* =========================================================
       25. VALIDACIÓN DEL CHECKOUT
       ========================================================= */

    if(checkout){

      checkout.addEventListener('click', function(event){

        validateCart();

        if(!Object.keys(cart).length){

          event.preventDefault();

          renderCart();

          toast('Tu carrito está vacío');

          return;

        }

        if(getEnvioOn()){

          var address = getDireccion().trim();

          if(address.length < 5){

            event.preventDefault();

            toast('Escribe tu dirección de envío 📍');

            var addressInput = document.getElementById(
              'cas-direccion'
            );

            if(addressInput){
              addressInput.focus();
            }

            return;

          }

        }

        // No vaciamos el carrito automáticamente.
        // El cliente puede necesitar revisar o reenviar el pedido.

      });

    }

    /* =========================================================
       26. BUSCADOR
       Nombre, código de barras, ID y categoría.
       ========================================================= */

    var searchActiveIdx = -1;
    var searchResults = [];
    var searchQuery = '';
    var searchDebounce = null;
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

      if(input){
        input.value = '';
      }

      clearSearchResults();

    }

    function highlightMatch(text, query){

      var original = String(text || '');

      if(!query) return esc(original);

      var normalizedOriginal = normalize(original);
      var normalizedQuery = normalize(query);

      var index = normalizedOriginal.indexOf(normalizedQuery);

      if(index === -1){
        return esc(original);
      }

      return esc(original.slice(0, index)) +

        '<span class="cas-search-highlight">' +

          esc(original.slice(index, index + query.length)) +

        '</span>' +

        esc(original.slice(index + query.length));

    }

    function matchesProduct(product, query){

      var q = normalize(query);

      if(!q) return true;

      var searchable = [

        product.name,
        product.barcode,
        product.id,
        product.cat,
        catName(product.cat)

      ].map(normalize).join(' ');

      return searchable.indexOf(q) !== -1;

    }

    function performLiveSearch(query){

      if(!resultsBox) return;

      query = (query || '').trim();

      if(!query){

        clearSearchResults();

        return;

      }

      searchQuery = query;

      var matches = ordenarProductos(
        PRODUCTS.filter(function(product){
          return matchesProduct(product, query);
        })
      );

      if(!matches.length){

        searchResults = [];
        searchActiveIdx = -1;

        resultsBox.innerHTML =

          '<div class="cas-search-empty">' +

            '🔍 Sin resultados para <strong>"' +
              esc(query) + '"</strong>' +

            '<br>' +

            '<span style="font-size:11px;opacity:.7">' +
              'Prueba con otra palabra, código o categoría' +
            '</span>' +

          '</div>';

        resultsBox.classList.add('open');

        return;

      }

      searchResults = matches.slice(0, 8);

      searchActiveIdx = 0;

      userNavigated = false;

      var itemsHTML = searchResults.map(function(product, index){

        var thumb = product.img
          ? '<img src="' + esc(product.img) +
            '" alt="" onerror="this.remove()">'
          : '';

        var stock = getStock(product);

        var availabilityHTML = stock > 0

          ? '<div class="cas-search-stock is-available">' +
              '● Disponible · ' + stock + ' unidades' +
            '</div>'

          : '<div class="cas-search-stock is-out">' +
              '● Agotado' +
            '</div>';

        return '' +

          '<div class="cas-search-item"' +
          ' data-idx="' + index + '"' +
          ' data-pid="' + esc(product.id) + '"' +
          ' role="option">' +

            '<div class="cas-search-thumb">' +
              thumb +
            '</div>' +

            '<div class="cas-search-info">' +

              '<div class="cas-search-name">' +
                highlightMatch(product.name, query) +
              '</div>' +

              '<div class="cas-search-cat">' +
                esc(catName(product.cat)) +
              '</div>' +

              availabilityHTML +

            '</div>' +

            '<div class="cas-search-price">' +
              money(product.price) +
            '</div>' +

          '</div>';

      }).join('');

      var seeAllHTML = matches.length > searchResults.length

        ? '<div class="cas-search-seeall" data-seeall="1">' +
            'Ver todos los resultados (' +
              matches.length +
            ') →' +
          '</div>'

        : '';

      resultsBox.innerHTML = itemsHTML + seeAllHTML;

      resultsBox.classList.add('open');

      updateSearchActive();

    }

    function updateSearchActive(){

      if(!resultsBox) return;

      var items = resultsBox.querySelectorAll(
        '.cas-search-item'
      );

      items.forEach(function(element, index){

        element.classList.toggle(
          'active',
          index === searchActiveIdx
        );

      });

      var active = items[searchActiveIdx];

      if(active && active.scrollIntoView){

        active.scrollIntoView({
          block: 'nearest'
        });

      }

    }

    function selectSearchResult(productId){

      var product = getProduct(productId);

      if(!product) return;

      var targetHash = '#/catalogo/' +
        encodeURIComponent(product.cat);

      clearSearch();

      if(location.hash === targetHash){

        renderCatalog(product.cat);

        setActiveChip(product.cat);

        highlightProductInGrid(productId);

      } else {

        location.hash = targetHash;

        setTimeout(function(){
          highlightProductInGrid(productId);
        }, 150);

        setTimeout(function(){
          highlightProductInGrid(productId);
        }, 400);

      }

    }

    function highlightProductInGrid(productId){

      if(!grid) return;

      var card = Array.from(
        grid.querySelectorAll('.cas-product')
      ).find(function(element){

        return String(element.dataset.id) === String(productId);

      });

      if(!card) return;

      card.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

      card.style.transition =
        'box-shadow .3s, transform .3s';

      card.style.boxShadow =
        '0 0 0 2px #ff4eaa, 0 0 30px #ff4eaa';

      card.style.transform = 'translateY(-3px)';

      setTimeout(function(){

        card.style.boxShadow = '';
        card.style.transform = '';

      }, 2000);

    }

    /* =========================================================
       27. FILTRAR CATÁLOGO POR BÚSQUEDA
       ========================================================= */

    function applyFilterToGrid(query){

      if(!grid) return;

      var q = normalize(query);

      var oldNoResults = grid.querySelector('.cas-no-results');

      if(oldNoResults){
        oldNoResults.remove();
      }

      if(!q){

        grid.querySelectorAll('.cas-product').forEach(function(card){
          card.style.display = '';
        });

        grid.querySelectorAll('.cas-cat-section').forEach(function(section){
          section.style.display = '';
        });

        return;

      }

      var anyGlobal = false;

      grid.querySelectorAll('.cas-cat-section').forEach(function(section){

        var anyVisible = false;

        section.querySelectorAll('.cas-product').forEach(function(card){

          var product = getProduct(card.dataset.id);

          var match = product
            ? matchesProduct(product, query)
            : normalize(card.dataset.name).indexOf(q) !== -1;

          card.style.display = match ? '' : 'none';

          if(match){
            anyVisible = true;
          }

        });

        section.style.display = anyVisible ? '' : 'none';

        if(anyVisible){
          anyGlobal = true;
        }

      });

      if(!anyGlobal){

        var noResults = document.createElement('div');

        noResults.className = 'cas-no-results';

        noResults.innerHTML =

          '<span>🔍</span>' +

          '<p>Sin resultados para "' +
            esc(query) + '"</p>' +

          '<small>Prueba con otra palabra, código o categoría.</small>';

        grid.appendChild(noResults);

      }

      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });

    }

    function filterByQuery(query){

      if(!query) return;

      query = query.trim();

      var normalizedQuery = normalize(query);

      clearSearchResults();

      if(location.hash === '#/catalogo'){

        applyFilterToGrid(query);

        if(input){
          input.value = query;
        }

      } else {

        pendingFilter = {
          q: query,
          ql: normalizedQuery
        };

        suppressHashClear = true;

        location.hash = '#/catalogo';

      }

    }

    /* =========================================================
       28. EVENTOS DEL BUSCADOR
       ========================================================= */

    if(input && resultsBox){

      input.addEventListener('input', function(){

        clearTimeout(searchDebounce);

        var query = input.value;

        if(!query.trim()){

          if(grid){

            grid.querySelectorAll('.cas-product').forEach(function(card){
              card.style.display = '';
            });

            grid.querySelectorAll('.cas-cat-section').forEach(function(section){
              section.style.display = '';
            });

            var oldNoResults = grid.querySelector('.cas-no-results');

            if(oldNoResults){
              oldNoResults.remove();
            }

          }

          clearSearchResults();

          return;

        }

        searchDebounce = setTimeout(function(){

          performLiveSearch(query);

        }, 120);

      });

      input.addEventListener('focus', function(){

        if(input.value.trim()){
          performLiveSearch(input.value);
        }

      });

      input.addEventListener('keydown', function(event){

        if(event.key === 'Escape'){

          clearSearch();

          input.blur();

          return;

        }

        if(!resultsBox.classList.contains('open')) return;

        if(event.key === 'ArrowDown'){

          event.preventDefault();

          if(!searchResults.length) return;

          userNavigated = true;

          searchActiveIdx =
            (searchActiveIdx + 1) % searchResults.length;

          updateSearchActive();

        } else if(event.key === 'ArrowUp'){

          event.preventDefault();

          if(!searchResults.length) return;

          userNavigated = true;

          searchActiveIdx =
            (searchActiveIdx - 1 + searchResults.length) %
            searchResults.length;

          updateSearchActive();

        } else if(event.key === 'Enter'){

          if(
            searchActiveIdx >= 0 &&
            searchResults[searchActiveIdx]
          ){

            event.preventDefault();

            selectSearchResult(
              searchResults[searchActiveIdx].id
            );

          }

        }

      });

    }

    if(resultsBox){

      resultsBox.addEventListener('mousedown', function(event){

        var item = event.target.closest('.cas-search-item');

        if(item){

          event.preventDefault();

          event.stopPropagation();

          selectSearchResult(item.dataset.pid);

          return;

        }

        var seeAll = event.target.closest('[data-seeall]');

        if(seeAll){

          event.preventDefault();

          event.stopPropagation();

          filterByQuery(searchQuery);

          return;

        }

      });

    }

    document.addEventListener('mousedown', function(event){

      if(!searchWrap) return;

      if(!searchWrap.contains(event.target)){
        clearSearch();
      }

    });

    if(form){

      form.addEventListener('submit', function(event){

        event.preventDefault();

        var query = input
          ? input.value.trim()
          : '';

        if(!query){

          clearSearchResults();

          return;

        }

        filterByQuery(query);

      });

    }

    /* =========================================================
       29. MAPA DE GOOGLE
       ========================================================= */

    var mapFacade = document.getElementById('cas-map-facade');

    if(mapFacade){

      var loadMap = function(){

        if(!mapFacade.parentNode) return;

        var iframe = document.createElement('iframe');

        iframe.className = 'cas-visit-map';

        iframe.title =
          'Mapa de ubicación de La Casita en Chetumal';

        iframe.src =
          'https://www.google.com/maps?q=MiniAbarrotes+La+Casita,+Calle+Aruba,+Bicentenario,+77086+Chetumal,+Q.R.&output=embed';

        iframe.referrerPolicy =
          'no-referrer-when-downgrade';

        iframe.allowFullscreen = true;

        mapFacade.replaceWith(iframe);

      };

      mapFacade.addEventListener('click', loadMap);

      if('IntersectionObserver' in window){

        var mapObserver = new IntersectionObserver(function(entries){

          if(entries[0].isIntersecting){

            mapObserver.disconnect();

            loadMap();

          }

        });

        mapObserver.observe(mapFacade);

      }

    }

    /* =========================================================
       30. ARRANQUE DE LA TIENDA
       ========================================================= */

    renderCarousel();

    renderHomeCats();

    renderFilterBar();

    renderHomeSections();

    renderCart();

    handleHash();

    /* =========================================================
       31. PUENTE PARA CHATBOT
       window.CASITA
       ========================================================= */

    window.CASITA = {

      addById: function(id){

        var product = getProduct(id);

        if(!product) return false;

        var stock = getStock(product);

        var currentQty = getCartQty(id);

        if(stock <= 0) return false;

        if(currentQty >= stock) return false;

        if(cart[id]){

          cart[id].qty++;

        } else {

          cart[id] = {

            name: product.name,

            price: Number(product.price) || 0,

            img: product.img || '',

            qty: 1,

            stock: stock

          };

        }

        renderCart();

        return true;

      },

      totals: totals,

      openCart: openCart,

      closeCart: closeCart,

      getProduct: getProduct,

      getStock: getStock,

      isAvailable: isAvailable,

      checkoutUrl: function(){

        validateCart();

        if(!Object.keys(cart).length){
          return '#';
        }

        return checkout ? checkout.href : '#';

      },

      getProducts: function(){
        return PRODUCTS.slice();
      },

      getCategories: function(){
        return CATEGORIES.slice();
      }

    };

    console.log('La Casita: catálogo cargado correctamente.');
    console.log('Productos:', PRODUCTS.length);
    console.log('Categorías:', CATEGORIES.length);

  } // Fin de iniciar()

})();
