/* ==========================================
   DATOS DE LA CASITA: carrusel y configuración
   Los productos se cargan desde data/catalogo.json
   ========================================== */
var SLIDES = [
  {
    type: 'image',
    src: 'img/fachada-enfrente.webp',
    kicker: '¡Bienvenido a La Casita!',
    title: 'Tu lugar para jugar y comer.',
    desc: 'Abarrotes, dulces, bebidas, botanas y snacks preparados para disfrutar. Explora nuestras categorías y pregunta por tus productos favoritos.',
    btn1: 'Explorar catálogo ↗',
    btn1Action: '#/catalogo',
    btn2: 'Pedir por WhatsApp',
    btn2Action: 'https://wa.me/529831121228?text=Hola%20La%20Casita%2C%20quiero%20hacer%20un%20pedido'
  },
  {
    type: 'image',
    src: 'img/fachada-juegos.webp',
    kicker: 'Zona Gaming',
    title: 'Ven a jugar con tus amigos.',
    desc: 'Contamos con Xbox, snacks y bebidas bien frías para que no te falte nada mientras juegas.',
    btn1: 'Ver Zona Gaming 🎮',
    btn1Action: '#cas-gaming-gallery',
    btn2: 'Consultar horarios',
    btn2Action: 'https://wa.me/529831121228?text=Hola%2C%20quisiera%20saber%20los%20horarios'
  }
];

/* Estas dos las llena app.js con fetch('data/catalogo.json') */
var CATEGORIES = [];
var PRODUCTS   = [];