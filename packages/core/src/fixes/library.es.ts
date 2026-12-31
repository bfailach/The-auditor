import type { FixEntry } from "./library.ts";

/**
 * The fix library in Spanish: one entry per rule in library.ts (a test checks that none is
 * missing). `before` and `after` are only here when the snippet contains words a person
 * would read; plain code is taken from the English entry.
 *
 * Writing rules: the same as in English, addressing the reader as "tú", in Spanish that
 * reads naturally in any country.
 */
export type FixText = Pick<FixEntry, "title" | "whatsWrong" | "whyItMatters" | "whoItAffects"> &
  Partial<Pick<FixEntry, "before" | "after">>;

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

const SCREEN_READER = "Quienes usan un lector de pantalla.";
const SCREEN_READER_VOICE = "Quienes usan un lector de pantalla o el control por voz.";
const KEYBOARD_SCREEN_READER = "Quienes navegan con el teclado o con un lector de pantalla.";
const SEARCH = "Cualquiera que te encuentre en un buscador.";
const EVERY_VISITOR = "Todos los visitantes.";

export const FIXES_ES: Record<string, FixText> = {
  // ───────────────────────── Accesibilidad ─────────────────────────
  "image-alt": {
    title: (n) => `${n} ${plural(n, "imagen no tiene", "imágenes no tienen")} descripción de texto`,
    whatsWrong:
      "Estas imágenes no tienen «texto alternativo» (alt), la descripción corta que un lector de pantalla lee en voz alta en lugar de la imagen.",
    whyItMatters:
      "Las personas ciegas oyen «imagen» o el nombre de un archivo en vez de lo que se ve. Si la imagen contiene información (horarios, un precio, un mapa), se la pierden por completo. Los buscadores tampoco pueden leerla.",
    whoItAffects: "Quienes usan un lector de pantalla y cualquiera a quien no le carguen las imágenes por una conexión lenta.",
    before: '<img src="/img/horario.png">',
    after:
      '<img src="/img/horario.png"\n     alt="Abierto de martes a domingo, de 7:00 a 15:00">\n\n<!-- ¿Es solo decorativa? Usa un alt vacío para que se omita: -->\n<img src="/img/separador.png" alt="">',
  },
  label: {
    title: (n) => `${n} ${plural(n, "campo de formulario no tiene", "campos de formulario no tienen")} etiqueta`,
    whatsWrong:
      "Estos campos de formulario no tienen una etiqueta asociada. Un texto de ejemplo (placeholder) que desaparece al escribir no es una etiqueta.",
    whyItMatters:
      "El lector de pantalla solo anuncia «editar texto», así que la persona tiene que adivinar qué escribir. Quien usa control por voz tampoco puede decir «clic en Correo». Estos formularios pierden pedidos y registros.",
    whoItAffects: "Quienes usan un lector de pantalla o control por voz, y cualquiera que olvide para qué era el campo al empezar a escribir.",
    before: '<input type="email" placeholder="Correo">',
    after: '<label for="email">Correo</label>\n<input id="email" type="email" autocomplete="email">',
  },
  "color-contrast": {
    title: (n) => `${n} ${plural(n, "texto es demasiado tenue", "textos son demasiado tenues")} para leerse bien`,
    whatsWrong:
      "El color del texto se parece demasiado al del fondo. El texto normal necesita una relación de contraste de al menos 4.5:1, y el texto grande, de 3:1.",
    whyItMatters:
      "El texto con poco contraste es difícil de leer para muchas personas, e imposible en un teléfono a pleno sol. Quien no puede leer tus precios o botones se va.",
    whoItAffects: "Personas con baja visión o daltonismo, personas mayores y cualquiera que use el teléfono al aire libre.",
    before: ".precio { color: #aaaaaa; } /* sobre blanco: 2.3:1 */",
    after: ".precio { color: #595959; } /* sobre blanco: 7.0:1 */",
  },
  "link-name": {
    title: (n) => `${n} ${plural(n, "enlace no tiene", "enlaces no tienen")} un nombre legible`,
    whatsWrong:
      "Estos enlaces no contienen texto que un lector de pantalla pueda anunciar, casi siempre porque son solo un icono o una imagen sin texto alternativo.",
    whyItMatters: "El lector de pantalla dice «enlace» sin indicar adónde lleva, así que la persona lo salta o se pierde.",
    whoItAffects: SCREEN_READER_VOICE,
    before: '<a href="https://instagram.com/tutienda"><svg>…</svg></a>',
    after: '<a href="https://instagram.com/tutienda" aria-label="Nuestro Instagram">\n  <svg aria-hidden="true">…</svg>\n</a>',
  },
  "button-name": {
    title: (n) => `${n} ${plural(n, "botón no tiene", "botones no tienen")} un nombre legible`,
    whatsWrong:
      "Estos botones no tienen texto que un lector de pantalla pueda anunciar. Suelen ser botones con solo un icono, como el de menú o el de cerrar.",
    whyItMatters: "La persona oye «botón» y tiene que adivinar qué hace, así que los menús y formularios se vuelven inutilizables.",
    whoItAffects: SCREEN_READER_VOICE,
    after: '<button class="menu-toggle" aria-label="Abrir menú">\n  <svg aria-hidden="true">…</svg>\n</button>',
  },
  "html-has-lang": {
    title: () => "La página no indica en qué idioma está",
    whatsWrong: "El elemento <html> no tiene el atributo lang.",
    whyItMatters:
      "Los lectores de pantalla eligen la pronunciación a partir de ese atributo. Sin él, un texto en español puede leerse con acento inglés y costar mucho de seguir. Los navegadores también lo usan para ofrecer la traducción.",
    whoItAffects: "Quienes usan un lector de pantalla y quienes dependen de la traducción automática.",
    after: '<html lang="es">',
  },
  "html-lang-valid": {
    title: () => "El código de idioma de la página no existe",
    whatsWrong: "El atributo lang de <html> tiene un valor que no es un código de idioma válido.",
    whyItMatters: "Los lectores de pantalla no pueden elegir la voz adecuada, así que el texto puede leerse con una pronunciación equivocada.",
    whoItAffects: SCREEN_READER,
    before: '<html lang="español">',
    after: '<html lang="es">',
  },
  "document-title": {
    title: () => "La página no tiene título",
    whatsWrong:
      "No hay un <title> en la cabecera de la página, así que la pestaña del navegador, los marcadores y los resultados de búsqueda no tienen nada que mostrar.",
    whyItMatters:
      "El título es lo primero que anuncia un lector de pantalla y lo que se ve en los resultados de búsqueda. Sin él, la página parece rota y recibe menos clics.",
    whoItAffects: "Cualquiera con varias pestañas abiertas, quienes usan un lector de pantalla y quienes te encuentran en un buscador.",
    after: '<head>\n  <meta charset="utf-8">\n  <title>Pan recién hecho cada día | Panadería del Puerto</title>\n</head>',
  },
  "heading-order": {
    title: (n) => `Los encabezados se saltan niveles en ${n} ${plural(n, "lugar", "lugares")}`,
    whatsWrong:
      "Los encabezados bajan más de un nivel de golpe, por ejemplo de <h1> directo a <h4>, normalmente para conseguir una letra más pequeña.",
    whyItMatters:
      "Quienes usan un lector de pantalla recorren la página por sus encabezados, como si fueran un índice. Si se saltan niveles, parece que faltan secciones.",
    whoItAffects: SCREEN_READER,
    before: "<h1>Nuestra carta</h1>\n<h4>Panes</h4>",
    after: '<h1>Nuestra carta</h1>\n<h2 class="encabezado-chico">Panes</h2>\n\n/* ajusta el tamaño con CSS, no con el nivel del encabezado */',
  },
  "page-has-heading-one": {
    title: () => "La página no tiene un encabezado principal",
    whatsWrong: "No hay ningún <h1> en la página.",
    whyItMatters: "Quienes usan un lector de pantalla saltan al <h1> para saber de qué trata la página. Los buscadores también se apoyan en él.",
    whoItAffects: "Quienes usan un lector de pantalla y tu posición en los buscadores.",
    before: '<div class="hero-title">Pan recién hecho cada día</div>',
    after: '<h1 class="hero-title">Pan recién hecho cada día</h1>',
  },
  "landmark-one-main": {
    title: () => "La página no señala su zona principal",
    whatsWrong: "No hay un elemento <main>, así que las tecnologías de apoyo no saben dónde empieza el contenido.",
    whyItMatters:
      "Quienes usan un lector de pantalla no pueden saltar la cabecera y el menú para ir al contenido, así que cada página empieza con el mismo recorrido largo.",
    whoItAffects: KEYBOARD_SCREEN_READER,
    before: '<div id="contenido">…</div>',
    after: '<main id="contenido">…</main>',
  },
  region: {
    title: (n) => `${n} ${plural(n, "parte del contenido está", "partes del contenido están")} fuera de las zonas de la página`,
    whatsWrong: "Hay contenido que no está dentro de una zona como <header>, <nav>, <main> o <footer>.",
    whyItMatters: "Quienes navegan por zonas nunca llegarán a ese contenido, o darán con él sin contexto.",
    whoItAffects: SCREEN_READER,
    before: '<div class="top">…menú…</div>\n<div class="contenido">…</div>',
    after: "<header>…menú…</header>\n<main>…</main>\n<footer>…</footer>",
  },
  bypass: {
    title: () => "No hay forma de saltar el menú",
    whatsWrong: "La página no tiene un enlace para saltar, un encabezado o una zona que permita pasar por alto la navegación repetida con el teclado.",
    whyItMatters: "Quienes navegan con el teclado tienen que pulsar Tab en cada opción del menú, en cada página, antes de llegar al contenido.",
    whoItAffects: KEYBOARD_SCREEN_READER,
    before: "<body>\n  <nav>…20 enlaces…</nav>\n  <div>…</div>",
    after: '<body>\n  <a class="skip-link" href="#main">Saltar al contenido</a>\n  <nav>…</nav>\n  <main id="main">…</main>',
  },
  list: {
    title: (n) => `${n} ${plural(n, "lista está mal construida", "listas están mal construidas")}`,
    whatsWrong: "Un <ul> o <ol> contiene elementos que no son <li>, <script> ni <template>.",
    whyItMatters:
      "Los lectores de pantalla anuncian «lista, 5 elementos» para que se sepa qué viene. Una lista mal construida anuncia un número equivocado, o ninguno.",
    whoItAffects: SCREEN_READER,
    before: "<ul>\n  <div>Pan de masa madre</div>\n</ul>",
    after: "<ul>\n  <li>Pan de masa madre</li>\n</ul>",
  },
  listitem: {
    title: (n) => `${n} ${plural(n, "elemento de lista está", "elementos de lista están")} fuera de una lista`,
    whatsWrong: "Un elemento <li> no está dentro de un <ul> o un <ol>.",
    whyItMatters: "Las tecnologías de apoyo no pueden presentarlo como parte de una lista, así que se pierde la estructura del contenido.",
    whoItAffects: SCREEN_READER,
    before: "<div>\n  <li>Pan de masa madre</li>\n</div>",
    after: "<ul>\n  <li>Pan de masa madre</li>\n</ul>",
  },
  "meta-viewport": {
    title: () => "El zoom está desactivado en teléfonos",
    whatsWrong: "La etiqueta viewport impide ampliar la página con los dedos (user-scalable=no o maximum-scale menor que 2).",
    whyItMatters: "Quienes necesitan letra más grande no pueden ampliar tu sitio en su teléfono.",
    whoItAffects: "Personas con baja visión y personas mayores.",
  },
  "frame-title": {
    title: (n) => `${n} ${plural(n, "marco incrustado no tiene", "marcos incrustados no tienen")} título`,
    whatsWrong: "Un <iframe> (un mapa, un video, un sistema de reservas) no tiene un título que lo describa.",
    whyItMatters: "El lector de pantalla solo anuncia «marco», así que la persona no sabe si vale la pena entrar.",
    whoItAffects: SCREEN_READER,
    after: '<iframe src="https://maps.example/embed?…"\n        title="Mapa para llegar a nuestra tienda"></iframe>',
  },
  "select-name": {
    title: (n) => `${n} ${plural(n, "menú desplegable no tiene", "menús desplegables no tienen")} etiqueta`,
    whatsWrong: "Un <select> no tiene una etiqueta asociada.",
    whyItMatters: "Quienes usan un lector de pantalla oyen la opción actual sin saber qué están eligiendo.",
    whoItAffects: SCREEN_READER_VOICE,
    after: '<label for="size">Tamaño del pan</label>\n<select id="size" name="size">…</select>',
  },
  "input-button-name": {
    title: (n) => `${n} ${plural(n, "botón de formulario no tiene", "botones de formulario no tienen")} texto`,
    whatsWrong: 'Un <input> de tipo "submit" o "button" tiene el valor vacío, así que no tiene un nombre legible.',
    whyItMatters: "Quien usa un lector de pantalla no sabe qué hace el botón, así que no puede enviar el formulario con confianza.",
    whoItAffects: SCREEN_READER,
    after: '<input type="submit" value="Enviar pedido">',
  },
  "aria-hidden-focus": {
    title: (n) => `Todavía se puede llegar con Tab a ${n} ${plural(n, "elemento oculto", "elementos ocultos")}`,
    whatsWrong: 'Algo marcado con aria-hidden="true" contiene un enlace o botón que sigue recibiendo el foco del teclado.',
    whyItMatters:
      "Quien navega con el teclado llega a un control que, según el lector de pantalla, no existe. Eso confunde y puede dejar a la persona atrapada.",
    whoItAffects: KEYBOARD_SCREEN_READER,
    before: '<div class="drawer" aria-hidden="true">\n  <a href="/carrito">Carrito</a>\n</div>',
    after: '<div class="drawer" hidden>\n  <a href="/carrito">Carrito</a>\n</div>\n\n<!-- o añade el atributo inert mientras está cerrado -->',
  },
  "nested-interactive": {
    title: (n) => `${n} ${plural(n, "control está", "controles están")} dentro de otro control`,
    whatsWrong: "Hay un botón o enlace dentro de otro botón o enlace.",
    whyItMatters: "Los lectores de pantalla solo anuncian el de fuera, y con el teclado no se puede llegar al de dentro.",
    whoItAffects: KEYBOARD_SCREEN_READER,
    before: '<a href="/producto/1">\n  Pan de masa madre <button>Añadir al carrito</button>\n</a>',
    after: '<div class="card">\n  <a href="/producto/1">Pan de masa madre</a>\n  <button>Añadir al carrito</button>\n</div>',
  },
  "duplicate-id-aria": {
    title: (n) => `${n} ${plural(n, "id está repetido", "ids están repetidos")} donde hay etiquetas que dependen de ${plural(n, "él", "ellos")}`,
    whatsWrong: "Dos elementos comparten un id al que apunta una etiqueta o un atributo ARIA.",
    whyItMatters: "La etiqueta se asocia al campo equivocado, así que el lector de pantalla anuncia un nombre que no es.",
    whoItAffects: SCREEN_READER,
    before: '<label for="email">Correo</label><input id="email">\n…\n<input id="email">',
    after: '<label for="email">Correo</label><input id="email">\n…\n<input id="email-boletin">',
  },
  "aria-allowed-attr": {
    title: (n) => `${n} ${plural(n, "elemento usa", "elementos usan")} atributos ARIA que no le${plural(n, "", "s")} corresponden`,
    whatsWrong: "Se usa un atributo ARIA en un elemento cuyo rol no lo admite.",
    whyItMatters: "Las tecnologías de apoyo pueden ignorarlo o anunciar algo engañoso.",
    whoItAffects: SCREEN_READER,
    before: '<a href="/carta" aria-checked="true">Carta</a>',
    after: '<a href="/carta" aria-current="page">Carta</a>',
  },
  "aria-required-attr": {
    title: (n) => `A ${n} ${plural(n, "control le falta", "controles les falta")} un estado ARIA obligatorio`,
    whatsWrong: "A un elemento con un rol ARIA le falta un atributo que ese rol necesita, por ejemplo una casilla sin aria-checked.",
    whyItMatters: "El lector de pantalla no sabe si está activado o desactivado, abierto o cerrado.",
    whoItAffects: SCREEN_READER,
    before: '<div role="checkbox">Sin gluten</div>',
    after: '<input type="checkbox" id="sg"> <label for="sg">Sin gluten</label>\n\n<!-- o conserva el div y añade role, aria-checked="false" y tabindex="0" -->',
  },
  "aria-valid-attr-value": {
    title: (n) => `${n} ${plural(n, "atributo ARIA tiene un valor no válido", "atributos ARIA tienen valores no válidos")}`,
    whatsWrong: "Un atributo ARIA tiene un valor que no admite, a menudo un id que no existe.",
    whyItMatters: "Se pierde la relación que describe (por ejemplo, que esta ayuda explica este campo).",
    whoItAffects: SCREEN_READER,
    before: '<input aria-describedby="email-ayuda">\n<!-- ningún elemento tiene id="email-ayuda" -->',
    after: '<input aria-describedby="email-ayuda">\n<p id="email-ayuda">Solo lo usamos para enviarte el recibo.</p>',
  },
  "target-size": {
    title: (n) => `${n} ${plural(n, "zona táctil es demasiado pequeña", "zonas táctiles son demasiado pequeñas")}`,
    whatsWrong: "Algunos enlaces o botones miden menos de 24 por 24 píxeles y están demasiado cerca de otros.",
    whyItMatters: "La gente toca lo que no quería, o no logra acertar, sobre todo en el teléfono.",
    whoItAffects: "Personas con temblores o destreza limitada, y cualquiera que use un teléfono.",
  },
  "scrollable-region-focusable": {
    title: (n) => `No se puede llegar con el teclado a ${n} ${plural(n, "zona con desplazamiento", "zonas con desplazamiento")}`,
    whatsWrong: "Una caja con su propia barra de desplazamiento no tiene contenido que reciba el foco, así que no se puede desplazar con el teclado.",
    whyItMatters: "Lo que queda más abajo en esa caja es invisible para quien no usa ratón.",
    whoItAffects: "Quienes navegan con el teclado.",
    after: '<div class="menu-table" style="overflow:auto"\n     tabindex="0" role="region" aria-label="Carta completa">…</div>',
  },
  "link-in-text-block": {
    title: (n) => `${n} ${plural(n, "enlace se distingue", "enlaces se distinguen")} solo por el color`,
    whatsWrong: "Los enlaces dentro de los párrafos solo se diferencian del texto que los rodea por el color.",
    whyItMatters: "Quien no percibe la diferencia de color no sabe que ahí hay un enlace.",
    whoItAffects: "Personas con daltonismo o baja visión.",
  },
  "autocomplete-valid": {
    title: (n) => `${n} ${plural(n, "campo tiene", "campos tienen")} un valor de autocomplete incorrecto`,
    whatsWrong: "El atributo autocomplete tiene un valor que los navegadores no reconocen.",
    whyItMatters: "El navegador no puede rellenar el campo, así que hay que escribirlo todo a mano.",
    whoItAffects: "Personas con dificultades motoras o de memoria, y cualquiera que use un teléfono.",
  },
  "empty-heading": {
    title: (n) => `${n} ${plural(n, "encabezado vacío", "encabezados vacíos")}`,
    whatsWrong: "Un encabezado no contiene texto.",
    whyItMatters: "Quienes recorren la página por encabezados con un lector de pantalla llegan a una parada en blanco.",
    whoItAffects: SCREEN_READER,
    after: '<h2><img src="/logo.png" alt="Panadería del Puerto"></h2>',
  },
  "svg-img-alt": {
    title: (n) => `${n} ${plural(n, "gráfico no tiene", "gráficos no tienen")} descripción de texto`,
    whatsWrong: 'Un <svg> con role="img" no tiene un nombre accesible.',
    whyItMatters: "Quienes usan un lector de pantalla oyen «imagen» y nada más.",
    whoItAffects: SCREEN_READER,
    after: '<svg role="img" aria-label="Las ventas subieron un 12% este mes">…</svg>',
  },

  // ───────────────────────── Rendimiento ─────────────────────────
  "largest-contentful-paint": {
    title: () => "El contenido principal tarda demasiado en aparecer",
    whatsWrong:
      "El Largest Contentful Paint (LCP), el momento en que aparece lo más grande de la pantalla (normalmente la imagen principal o el titular), supera el objetivo de 2.5 segundos.",
    whyItMatters: "La gente se queda mirando una página vacía o a medio dibujar. Con cada segundo de más se va una parte, y Google usa el LCP para posicionar.",
    whoItAffects: "Todo el mundo, sobre todo quienes usan un teléfono o una conexión lenta.",
    after:
      '<!-- no uses carga diferida en la imagen principal; indícale al navegador que importa -->\n<img src="/hero.avif" width="1600" height="900"\n     fetchpriority="high" alt="…">',
  },
  "cumulative-layout-shift": {
    title: () => "La página da saltos mientras carga",
    whatsWrong:
      "El Cumulative Layout Shift (CLS) supera 0.1: el contenido se mueve después de aparecer, normalmente porque hay imágenes o anuncios que cargan sin espacio reservado.",
    whyItMatters: "La gente toca el botón equivocado o pierde el hilo de lo que leía. Google usa el CLS para posicionar.",
    whoItAffects: "Todo el mundo, sobre todo en el teléfono.",
    before: '<img src="/carta.jpg" alt="Carta">',
    after: '<img src="/carta.jpg" alt="Carta" width="800" height="600">\n\n/* o reserva el espacio con CSS */\n.banner { aspect-ratio: 16 / 9; }',
  },
  "total-blocking-time": {
    title: () => "Los scripts congelan la página mientras carga",
    whatsWrong:
      "El Total Blocking Time (TBT) es alto: hay JavaScript que tarda en ejecutarse y mantiene ocupado al navegador, así que los toques y clics esperan. En una prueba de laboratorio es la mejor aproximación al INP, que necesita datos de visitas reales.",
    whyItMatters: "Los botones parecen rotos porque no pasa nada al tocarlos. Esa lentitud es lo que mide el INP de Google.",
    whoItAffects: "Todo el mundo, sobre todo quienes tienen un teléfono económico.",
    after:
      '<script src="/analytics.js" defer></script>\n<!-- carga lo que no es esencial cuando la página ya se pueda usar -->\n<script>\n  addEventListener("load", () => import("/chat-widget.js"));\n</script>',
  },
  "render-blocking-insight": {
    title: () => "Hay archivos que impiden que la página se dibuje",
    whatsWrong: "Las hojas de estilo o los scripts de la cabecera tienen que terminar de descargarse antes de que el navegador pueda dibujar nada.",
    whyItMatters: "La pantalla se queda en blanco más tiempo del necesario.",
    whoItAffects: "Todo el mundo, sobre todo quienes tienen una conexión lenta.",
    after:
      '<head>\n  <script src="/js/slider.js" defer></script>\n  <style>/* las pocas reglas que necesita lo primero que se ve */</style>\n  <link rel="stylesheet" href="/css/all.css" media="print" onload="this.media=\'all\'">\n</head>',
  },
  "image-delivery-insight": {
    title: () => "Las imágenes pesan más de lo necesario",
    whatsWrong: "Algunas imágenes pesan o miden más de lo que requiere el espacio en que se muestran, o usan un formato antiguo.",
    whyItMatters: "Las imágenes demasiado grandes son la causa más común de que los sitios de pequeños negocios carguen lento, y consumen los datos móviles de tus visitantes.",
    whoItAffects: "Todo el mundo, sobre todo quienes usan un teléfono o pagan por sus datos.",
  },
  "unused-javascript": {
    title: () => "La página descarga JavaScript que nunca ejecuta",
    whatsWrong: "Gran parte del JavaScript que se envía al navegador no se usa en esta página.",
    whyItMatters: "Cada kilobyte sin usar se tiene que descargar y procesar igualmente antes de que la página esté lista.",
    whoItAffects: "Todo el mundo, sobre todo quienes usan un teléfono.",
    after: '<!-- carga el código de cada página solo donde hace falta -->\n<script type="module" src="/js/home.js"></script>',
  },
  "unused-css-rules": {
    title: () => "La página descarga CSS que nunca usa",
    whatsWrong: "La mayoría de las reglas de las hojas de estilo no se aplican a nada en esta página. A menudo se carga un framework de CSS entero para usar unas pocas clases.",
    whyItMatters: "Las hojas de estilo bloquean el dibujado, así que el CSS sin usar retrasa lo primero que se ve.",
    whoItAffects: "Todo el mundo, sobre todo quienes tienen una conexión lenta.",
    after: '<!-- genera solo las clases que usas (p. ej. con PurgeCSS o el análisis de contenido de Tailwind) -->\n<link rel="stylesheet" href="/css/site.css"> <!-- 14 KB -->',
  },
  "cache-insight": {
    title: () => "El navegador no guarda los archivos para la próxima visita",
    whatsWrong: "Las imágenes, los scripts y los estilos se envían con una duración de caché corta, o sin ella.",
    whyItMatters: "Quienes vuelven a tu sitio descargan los mismos archivos en cada visita.",
    whoItAffects: "Tus visitantes y clientes habituales.",
    after: "# para archivos con versión, como /assets/app.3f9a1c.js\nCache-Control: public, max-age=31536000, immutable",
  },
  "document-latency-insight": {
    title: () => "La propia página tarda en llegar",
    whatsWrong: "El servidor tarda en enviar el HTML, redirige antes o lo envía sin comprimir.",
    whyItMatters: "Nada más puede empezar hasta que llega el HTML, así que este retraso se suma a todo lo demás.",
    whoItAffects: "Todo el mundo.",
    before: "Content-Encoding: (ninguno)",
    after: "# nginx\ngzip on;\ngzip_types text/html text/css application/javascript;\n# o activa Brotli o la compresión en los ajustes de tu hosting",
  },
  "font-display-insight": {
    title: () => "El texto es invisible mientras cargan las fuentes",
    whatsWrong: "Las fuentes web se cargan sin la regla font-display, así que el texto queda oculto hasta que llega el archivo de la fuente.",
    whyItMatters: "Se ven espacios en blanco donde debería haber palabras.",
    whoItAffects: "Cualquiera con una conexión lenta.",
  },
  "lcp-discovery-insight": {
    title: () => "La imagen principal se descubre demasiado tarde",
    whatsWrong: "El navegador descubre tarde la imagen más grande porque tiene carga diferida, está definida en el CSS o la añade JavaScript.",
    whyItMatters: "Lo más grande de la pantalla aparece al final, y es lo que más se nota.",
    whoItAffects: "Todo el mundo.",
    after: '<link rel="preload" as="image" href="/hero.avif" fetchpriority="high">\n<!-- o usa un <img fetchpriority="high"> real en el HTML -->',
  },
  "legacy-javascript-insight": {
    title: () => "Los navegadores modernos reciben código para navegadores antiguos",
    whatsWrong: "Los scripts incluyen polyfills y transformaciones que los navegadores modernos no necesitan.",
    whyItMatters: "Es código de más para descargar y ejecutar, sin ningún beneficio para casi todos los visitantes.",
    whoItAffects: "Todo el mundo.",
  },
  "third-parties-insight": {
    title: () => "Los scripts de terceros hacen más lenta la página",
    whatsWrong: "El código de otras empresas (chat, anuncios, rastreadores, contenido incrustado) ocupa gran parte del tiempo de carga.",
    whyItMatters: "Estos servicios los pagas con la paciencia de tus visitantes.",
    whoItAffects: "Todo el mundo.",
    after: '<!-- cárgalo cuando alguien lo pida -->\n<button id="chat">Chatea con nosotros</button>\n<script>\n  chat.onclick = () => import("https://widget.example/chat.js");\n</script>',
  },
  "dom-size-insight": {
    title: () => "La página tiene demasiados elementos",
    whatsWrong: "La página tiene una cantidad muy grande de elementos HTML, a menudo por los creadores visuales de páginas o por menús largos ocultos.",
    whyItMatters: "Cada cambio de estilo y cada toque tiene que recorrerlos todos, así que la página se siente pesada.",
    whoItAffects: "Todo el mundo, sobre todo en teléfonos económicos.",
    before: "<div><div><div><div><p>Hola</p></div></div></div></div>",
    after: "<p>Hola</p>",
  },

  // ───────────────────────── Seguridad ─────────────────────────
  "sec-no-https": {
    title: () => "El sitio no usa HTTPS",
    whatsWrong: "Las páginas se cargan por http://, así que todo viaja sin cifrar.",
    whyItMatters:
      "Cualquiera en la misma red Wi-Fi puede leer o cambiar lo que tus visitantes ven y envían, incluidos los datos de los formularios. Los navegadores marcan el sitio como «No seguro».",
    whoItAffects: "Todos los visitantes y tu reputación.",
    before: "http://tu-sitio.com",
    after: "# La mayoría de los hostings ofrece certificados gratis (Let's Encrypt). Después, redirige:\nserver {\n  listen 80;\n  return 301 https://$host$request_uri;\n}",
  },
  "sec-cert-invalid": {
    title: () => "El certificado de seguridad del sitio no es válido",
    whatsWrong: "El certificado HTTPS está vencido, se emitió para otro nombre o no es de confianza.",
    whyItMatters: "Los navegadores muestran una advertencia a pantalla completa y la mayoría de la gente se da la vuelta.",
    whoItAffects: EVERY_VISITOR,
    before: "certificado: vencido / de otro nombre / autofirmado",
    after: '# renuévalo y automatízalo, p. ej. con certbot\ncertbot renew --deploy-hook "systemctl reload nginx"',
  },
  "sec-cert-expiring": {
    title: () => "El certificado de seguridad vence en menos de 14 días",
    whatsWrong: "El certificado HTTPS es válido ahora, pero vence pronto.",
    whyItMatters: "Si no se renueva a tiempo, los navegadores bloquearán el sitio con una advertencia.",
    whoItAffects: "Todos los visitantes, desde el día en que venza.",
    before: "notAfter: (dentro de unos días)",
    after: "# comprueba que la renovación automática está configurada\ncertbot renew --dry-run",
  },
  "sec-hsts": {
    title: () => "No se les pide a los navegadores que usen siempre HTTPS",
    whatsWrong: "Falta la cabecera Strict-Transport-Security (HSTS).",
    whyItMatters: "Quien escribe tu dirección sin https:// hace una petición sin protección que un atacante en una red Wi-Fi pública puede interceptar.",
    whoItAffects: "Quienes te visitan desde redes compartidas o públicas.",
    before: "(sin cabecera Strict-Transport-Security)",
  },
  "sec-csp": {
    title: () => "Falta la cabecera Content-Security-Policy",
    whatsWrong: "El sitio no les dice a los navegadores de qué orígenes se permiten scripts y estilos.",
    whyItMatters: "Si un atacante logra inyectar un script (por un formulario de comentarios o un plugin comprometido), nada impide que se ejecute.",
    whoItAffects: "Todos los visitantes, si alguna vez comprometen el sitio.",
    before: "(sin cabecera Content-Security-Policy)",
    after:
      "# empieza en modo de solo informe (report-only) y después aplícala\nContent-Security-Policy: default-src 'self'; img-src 'self' data: https:;\n  script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'",
  },
  "sec-frame": {
    title: () => "Otros sitios pueden incrustar tus páginas en un marco",
    whatsWrong: "No está definida la cabecera X-Frame-Options ni una regla frame-ancestors en la CSP.",
    whyItMatters: "Otro sitio puede mostrar tu página dentro de un marco invisible y engañar a la gente para que haga clic (clickjacking).",
    whoItAffects: "Usuarios con la sesión iniciada y cualquiera que rellene tus formularios.",
    before: "(sin cabecera X-Frame-Options)",
    after: "Content-Security-Policy: frame-ancestors 'self'\n# o, para navegadores antiguos\nX-Frame-Options: SAMEORIGIN",
  },
  "sec-nosniff": {
    title: () => "Los navegadores pueden adivinar el tipo de los archivos",
    whatsWrong: "Falta la cabecera X-Content-Type-Options.",
    whyItMatters: "Un navegador puede tratar un archivo subido como si fuera un script, y eso se puede aprovechar para un ataque.",
    whoItAffects: "Tus visitantes, si el sitio publica archivos subidos por usuarios.",
    before: "(sin cabecera X-Content-Type-Options)",
  },
  "sec-referrer": {
    title: () => "Las direcciones completas de tus páginas se filtran a otros sitios",
    whatsWrong: "No hay una Referrer-Policy definida, así que los navegadores antiguos envían la dirección completa de la página de la que viene cada persona.",
    whyItMatters: "Las direcciones pueden contener búsquedas, números de pedido o códigos para restablecer contraseñas, y otros sitios los verían.",
    whoItAffects: "La privacidad de tus visitantes.",
    before: "(sin cabecera Referrer-Policy)",
  },
  "sec-cookie-secure": {
    title: (n) => `${n} ${plural(n, "cookie no está marcada", "cookies no están marcadas")} como Secure`,
    whatsWrong: "Hay cookies sin el atributo Secure, así que el navegador puede enviarlas por http sin cifrar.",
    whyItMatters: "Una cookie de sesión enviada sin cifrar se puede robar en una red Wi-Fi pública y usarse para entrar como si fuera tu visitante.",
    whoItAffects: "Usuarios con la sesión iniciada y clientes.",
  },
  "sec-cookie-httponly": {
    title: (n) => `Los scripts pueden leer ${n} ${plural(n, "cookie", "cookies")}`,
    whatsWrong: "Hay cookies que parecen de sesión y no tienen el atributo HttpOnly.",
    whyItMatters: "Cualquier script de la página, incluso uno inyectado, puede leerlas y robarlas.",
    whoItAffects: "Usuarios con la sesión iniciada.",
  },
  "sec-mixed-content": {
    title: (n) => `${n} ${plural(n, "archivo se carga", "archivos se cargan")} por http sin cifrar en páginas seguras`,
    whatsWrong: "Hay páginas HTTPS que cargan imágenes, scripts o estilos por http://.",
    whyItMatters:
      "Los navegadores bloquean los scripts no seguros (así que partes de la página dejan de funcionar) y avisan de las imágenes no seguras. Un atacante puede cambiar el archivo por otro.",
    whoItAffects: EVERY_VISITOR,
    after:
      '<script src="https://cdn.example.com/slider.js"></script>\n\n# o, como red de seguridad\nContent-Security-Policy: upgrade-insecure-requests',
  },
  "sec-exposed-git": {
    title: () => "Cualquiera puede descargar la carpeta /.git de tu sitio",
    whatsWrong: "La carpeta de control de versiones del sitio es accesible públicamente.",
    whyItMatters: "Con ella cualquiera puede reconstruir tu código fuente, incluidas las contraseñas o claves que se hayan guardado alguna vez.",
    whoItAffects: "Tú y los datos de tus clientes.",
  },
  "sec-exposed-env": {
    title: () => "Cualquiera puede descargar el archivo de configuración .env de tu sitio",
    whatsWrong: "Un archivo .env, que suele contener contraseñas de bases de datos y claves de API, es accesible públicamente.",
    whyItMatters:
      "Con esos secretos se puede leer o borrar tu base de datos y generar gastos en tus cuentas. Dalos por filtrados y cámbialos.",
    whoItAffects: "Tú y los datos de tus clientes.",
    after:
      "# 1. cambia todos los secretos del archivo\n# 2. bloquea los archivos que empiezan con punto (nginx)\nlocation ~ /\\.(?!well-known) { deny all; }\n# 3. guarda el .env fuera de la carpeta pública del sitio",
  },
  "sec-vulnerable-library": {
    title: (n) =>
      `${n} ${plural(n, "biblioteca de JavaScript tiene", "bibliotecas de JavaScript tienen")} una versión con avisos de seguridad publicados`,
    whatsWrong:
      "El sitio carga una versión de una biblioteca de JavaScript que tiene avisos de seguridad publicados. Se detecta por el número de versión que informa la página; el auditor no comprueba si tu sitio usa la función afectada.",
    whyItMatters: "Si tus páginas usan la función afectada, la forma de atacarla ya es pública. Al actualizar, desaparece la duda.",
    whoItAffects: "Todos los visitantes y cualquiera cuyos datos maneje el sitio.",
    after: '<script src="/js/jquery-3.7.1.min.js"></script>\n<!-- después comprueba que los plugins sigan funcionando -->',
  },
  "sec-server-version": {
    title: () => "El servidor anuncia la versión exacta de su software",
    whatsWrong: "Cabeceras de respuesta como Server o X-Powered-By incluyen números de versión.",
    whyItMatters: "Les dice a los atacantes exactamente qué fallos conocidos probar.",
    whoItAffects: "Tú.",
  },

  // ───────────────────────── SEO y buenas prácticas ─────────────────────────
  "seo-title-missing": {
    title: (_n, p) => `${p} ${plural(p, "página no tiene", "páginas no tienen")} título`,
    whatsWrong: "La página no tiene <title>, o está vacío.",
    whyItMatters: "El título es el enlace azul de los resultados de búsqueda. Si falta, los buscadores inventan uno o muestran la dirección.",
    whoItAffects: SEARCH,
    after: "<title>Pan de masa madre y repostería | Panadería del Puerto</title>",
  },
  "seo-title-length": {
    title: (_n, p) => `${p} ${plural(p, "página tiene", "páginas tienen")} un título demasiado corto o demasiado largo`,
    whatsWrong: "El título tiene menos de 10 caracteres o más de 65.",
    whyItMatters: "Un título corto no dice lo suficiente para ganarse el clic; uno largo se corta en los resultados de búsqueda.",
    whoItAffects: SEARCH,
    before: "<title>Inicio</title>",
    after: "<title>Pan recién hecho cada día | Panadería del Puerto</title>",
  },
  "seo-title-duplicate": {
    title: (_n, p) => `${p} páginas comparten el mismo título`,
    whatsWrong: "Varias páginas usan exactamente el mismo <title>.",
    whyItMatters: "Los buscadores no pueden distinguir las páginas y pueden mostrar la que no es.",
    whoItAffects: SEARCH,
    before: "<title>Panadería del Puerto</title>  <!-- en todas las páginas -->",
    after: "<title>Carta | Panadería del Puerto</title>\n<title>Pedidos en línea | Panadería del Puerto</title>",
  },
  "seo-description-missing": {
    title: (_n, p) => `${p} ${plural(p, "página no tiene", "páginas no tienen")} meta descripción`,
    whatsWrong: "Falta la meta descripción, el resumen que aparece bajo el título en los resultados de búsqueda.",
    whyItMatters: "Los buscadores eligen en su lugar una frase cualquiera, que rara vez vende la página.",
    whoItAffects: SEARCH,
    before: "<head>\n  <title>Carta | Panadería del Puerto</title>\n</head>",
    after:
      '<head>\n  <title>Carta | Panadería del Puerto</title>\n  <meta name="description"\n        content="Pan de masa madre, de centeno y repostería, horneados cada mañana. Consulta los precios y haz tu pedido.">\n</head>',
  },
  "seo-viewport-missing": {
    title: (_n, p) => `${p} ${plural(p, "página no está preparada", "páginas no están preparadas")} para teléfonos`,
    whatsWrong: "Falta la etiqueta meta viewport, así que los teléfonos muestran la versión de escritorio en miniatura.",
    whyItMatters: "La letra es diminuta y cuesta tocar los botones. Google posiciona las páginas según su versión móvil.",
    whoItAffects: "Cualquiera que use un teléfono, es decir, la mayoría de los visitantes.",
  },
  "seo-canonical-missing": {
    title: (_n, p) => `${p} ${plural(p, "página no tiene", "páginas no tienen")} dirección canónica`,
    whatsWrong: "Falta un enlace rel=canonical que diga cuál es la dirección oficial de esta página.",
    whyItMatters:
      "Si se llega a la misma página por varias direcciones (con y sin www, con parámetros de seguimiento), su posicionamiento se reparte entre ellas.",
    whoItAffects: "Tu posición en los buscadores.",
    after: '<head>\n  <link rel="canonical" href="https://panaderia.example/carta">\n</head>',
  },
  "seo-noindex": {
    title: (_n, p) => `${p} ${plural(p, "página pide", "páginas piden")} a los buscadores que no la${plural(p, "", "s")} muestren`,
    whatsWrong: "La página tiene una regla «noindex» para robots, que a menudo queda olvidada de un sitio de pruebas.",
    whyItMatters: "Los buscadores quitarán la página de sus resultados.",
    whoItAffects: "Cualquiera que te hubiera encontrado en un buscador.",
    after: '<!-- quítala, o permite la indexación de forma explícita -->\n<meta name="robots" content="index, follow">',
  },
  "seo-robots-missing": {
    title: () => "No hay archivo robots.txt",
    whatsWrong: "El sitio no tiene /robots.txt, el archivo que les dice a los buscadores qué rastrear y dónde está el mapa del sitio.",
    whyItMatters: "No es grave, pero es el lugar habitual para indicarles dónde está tu mapa del sitio.",
    whoItAffects: "Tu visibilidad en los buscadores.",
    after: "# /robots.txt\nUser-agent: *\nAllow: /\nSitemap: https://panaderia.example/sitemap.xml",
  },
  "seo-sitemap-missing": {
    title: () => "No hay mapa del sitio (sitemap)",
    whatsWrong: "No se encontró un mapa del sitio en /sitemap.xml ni indicado en robots.txt.",
    whyItMatters: "Un mapa del sitio ayuda a los buscadores a encontrar todas las páginas, sobre todo las nuevas y las que reciben pocos enlaces.",
    whoItAffects: "Tu visibilidad en los buscadores.",
    after:
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://panaderia.example/</loc></url>\n  <url><loc>https://panaderia.example/carta</loc></url>\n</urlset>',
  },
  "seo-broken-links": {
    title: (n) => `${n} ${plural(n, "enlace roto", "enlaces rotos")}`,
    whatsWrong: "Hay enlaces del sitio que llevan a páginas que devuelven un error (404, 500) o no responden.",
    whyItMatters: "La gente se topa con un callejón sin salida, y los buscadores ven un sitio descuidado.",
    whoItAffects: "Cualquiera que haga clic en ellos.",
    before: '<a href="/tarjetas-regalo">Tarjetas de regalo</a>  <!-- 404 -->',
    after:
      '<a href="/tienda/tarjetas-regalo">Tarjetas de regalo</a>\n\n# o redirige la dirección antigua (nginx)\nlocation = /tarjetas-regalo { return 301 /tienda/tarjetas-regalo; }',
  },
  "seo-h1-missing": {
    title: (_n, p) => `${p} ${plural(p, "página no tiene", "páginas no tienen")} encabezado principal`,
    whatsWrong: "La página no tiene un encabezado <h1>.",
    whyItMatters: "Los buscadores usan el encabezado principal para entender de qué trata la página.",
    whoItAffects: "Tu posición en los buscadores.",
    before: '<div class="title">Nuestra carta</div>',
    after: "<h1>Nuestra carta</h1>",
  },
  "bp-console-errors": {
    title: (n, p) => `${n} ${plural(n, "error", "errores")} de JavaScript en ${p} ${plural(p, "página", "páginas")}`,
    whatsWrong: "El navegador registró errores al cargar la página: un script falló o un archivo no se pudo cargar.",
    whyItMatters: "Puede que algo de la página no funcione, como un menú, un formulario o el botón de pagar, muchas veces sin que nadie se dé cuenta.",
    whoItAffects: "Cualquiera que necesite la función que falla.",
    after:
      "// comprueba que el elemento existe antes de usarlo\nconst btn = document.querySelector('#pedido');\nbtn?.addEventListener('click', abrirFormulario);",
  },
};

/**
 * Spanish headlines for the axe-core rules that have no hand-written fix yet. In English
 * these reports show axe's own text.
 */
export const AXE_TITLES_ES: Record<string, string> = {
  accesskeys: "Cada valor de accesskey debe usarse una sola vez",
  "area-alt": "Los elementos <area> activos necesitan texto alternativo",
  "aria-allowed-role": "El rol ARIA debe ser adecuado para el elemento",
  "aria-braille-equivalent": "Los atributos aria-braille necesitan un equivalente que no sea braille",
  "aria-command-name": "Los botones, enlaces y opciones de menú ARIA necesitan un nombre accesible",
  "aria-conditional-attr": "Los atributos ARIA deben usarse como indica el rol del elemento",
  "aria-deprecated-role": "No deben usarse roles ARIA obsoletos",
  "aria-dialog-name": "Los cuadros de diálogo ARIA necesitan un nombre accesible",
  "aria-hidden-body": 'El <body> de la página no debe tener aria-hidden="true"',
  "aria-input-field-name": "Los campos de entrada ARIA necesitan un nombre accesible",
  "aria-meter-name": "Los medidores ARIA necesitan un nombre accesible",
  "aria-progressbar-name": "Las barras de progreso ARIA necesitan un nombre accesible",
  "aria-prohibited-attr": "Los elementos solo deben usar atributos ARIA permitidos",
  "aria-required-children": "Algunos roles ARIA deben contener ciertos elementos hijos",
  "aria-required-parent": "Algunos roles ARIA deben estar dentro de ciertos elementos padre",
  "aria-roledescription": "aria-roledescription solo debe usarse en elementos con un rol semántico",
  "aria-roles": "Los roles ARIA deben tener valores válidos",
  "aria-tab-name": "Las pestañas ARIA necesitan un nombre accesible",
  "aria-text": 'Los elementos con role="text" no deben contener nada que reciba el foco',
  "aria-toggle-field-name": "Las casillas, opciones e interruptores ARIA necesitan un nombre accesible",
  "aria-tooltip-name": "Las ayudas emergentes ARIA necesitan un nombre accesible",
  "aria-treeitem-name": "Los elementos de árbol ARIA necesitan un nombre accesible",
  "aria-valid-attr": "Los nombres de los atributos ARIA deben ser válidos",
  "audio-caption": "Los elementos <audio> necesitan una pista de subtítulos",
  "avoid-inline-spacing": "El espaciado del texto definido en línea debe poder ajustarse con hojas de estilo propias",
  blink: "El elemento <blink> está obsoleto y no debe usarse",
  "css-orientation-lock": "El CSS no debe bloquear la orientación de la pantalla",
  "definition-list": "Los elementos <dl> solo deben contener grupos ordenados de <dt> y <dd>",
  dlitem: "Los elementos <dt> y <dd> deben estar dentro de un <dl>",
  "empty-table-header": "Los encabezados de tabla no deben estar vacíos",
  "focus-order-semantics": "Los elementos que reciben el foco deben tener un rol adecuado",
  "form-field-multiple-labels": "Un campo de formulario no debe tener varias etiquetas",
  "frame-focusable-content": "Los marcos con contenido que recibe el foco no deben tener tabindex=-1",
  "frame-tested": "Hay marcos que no se pudieron revisar con axe-core",
  "frame-title-unique": "Cada marco debe tener un título distinto",
  "hidden-content": "Hay contenido oculto que conviene revisar",
  "html-xml-lang-mismatch": "Los atributos lang y xml:lang de <html> deben indicar el mismo idioma",
  "image-redundant-alt": "El texto alternativo no debe repetir el texto que ya acompaña a la imagen",
  "input-image-alt": "Los botones de imagen necesitan texto alternativo",
  "label-content-name-mismatch": "El nombre accesible debe incluir el texto visible del elemento",
  "label-title-only": "Los campos de formulario deben tener una etiqueta visible",
  "landmark-banner-is-top-level": "La cabecera principal no debe estar dentro de otra zona de la página",
  "landmark-complementary-is-top-level": "Los elementos <aside> no deben estar dentro de otra zona de la página",
  "landmark-contentinfo-is-top-level": "El pie de página principal no debe estar dentro de otra zona de la página",
  "landmark-main-is-top-level": "La zona principal no debe estar dentro de otra zona de la página",
  "landmark-no-duplicate-banner": "La página no debe tener más de una cabecera principal",
  "landmark-no-duplicate-contentinfo": "La página no debe tener más de un pie de página principal",
  "landmark-no-duplicate-main": "La página no debe tener más de una zona principal",
  "landmark-unique": "Cada zona de la página debe distinguirse por su rol o su nombre",
  marquee: "El elemento <marquee> está obsoleto y no debe usarse",
  "meta-refresh": "La página no debe recargarse ni redirigir sola después de una espera",
  "meta-viewport-large": "Se debe poder ampliar el texto hasta el 500%",
  "no-autoplay-audio": "Los elementos <video> y <audio> no deben reproducir sonido automáticamente",
  "object-alt": "Los elementos <object> necesitan texto alternativo",
  "p-as-heading": "No deben usarse párrafos con estilo como si fueran encabezados",
  "presentation-role-conflict": "Los elementos marcados como decorativos deben poder ignorarse siempre",
  "role-img-alt": 'Los elementos con role="img" necesitan texto alternativo',
  "scope-attr-valid": "El atributo scope debe usarse correctamente",
  "server-side-image-map": "No deben usarse mapas de imagen del lado del servidor",
  "skip-link": "El destino del enlace para saltar debe existir y poder recibir el foco",
  "summary-name": "Los elementos <summary> necesitan un texto legible",
  tabindex: "Ningún elemento debe tener un tabindex mayor que cero",
  "table-duplicate-name": "El resumen y el título de una tabla no deben ser iguales",
  "table-fake-caption": "No deben usarse celdas como si fueran el título de una tabla",
  "td-has-header": "En las tablas grandes, cada celda con datos necesita un encabezado asociado",
  "td-headers-attr": "El atributo headers de una celda debe apuntar a encabezados <th> de la misma tabla",
  "th-has-data-cells": "Los encabezados de una tabla deben corresponder a celdas con datos",
  "valid-lang": "El atributo lang debe tener un valor válido",
  "video-caption": "Los elementos <video> necesitan subtítulos",
};
