# Despliegue_Prueba — La Forja del Lúpulo (Craft Brewery & Taproom)

Aplicación web multipágina desarrollada con **HTML5 semántico**, **CSS3 moderno** (con barra lateral izquierda fija **`leftBar`**) y **Vanilla JavaScript** interactivo, ambientada en una fábrica de cerveza artesanal independiente y su Taproom de degustación.

## Estructura del Proyecto

```text
.
├── index.html            # 00 · Portada + Simulador Físico de Tiraje en Canvas + Pizarra de Grifos
├── instalaciones.html    # 01 · Sala de Cocción + BrewLab (Diseñador de Recetas en Tiempo Real)
├── catalogo.html         # 02 · Carta de 10 Cervezas + Comparador VS Radar Dual + Modal de Cata
├── efemerides.html       # 03 · Sommelier Interactivo de Maridaje + Cuenta Atrás + Agenda RSVP
├── visitas.html          # 04 · Plano Interactivo SVG de Mesas del Taproom + Generador de Pase
├── css/
│   └── styles.css        # Sistema de diseño editorial, LeftBar fijo, cajón móvil y paneles
├── js/
│   ├── data.js           # Base de datos de cervezas, perfiles radar, levaduras, eventos y mesas
│   └── app.js            # Motor Canvas, BrewLab, radar SVG, Tabla de Cata global y reservas
└── assets/
    └── favicon.svg       # Emblema vectorial de flor de lúpulo artesanal
```

## Funcionalidades Interactivas (JavaScript)

1. **Simulador «El Tirador Maestro» (`index.html`)**: Motor en HTML5 Canvas con física de espuma, inclinación del vaso (`45°` vs `90°`), burbujas de carbonatación en tiempo real, cambio entre los 6 grifos reales (con su color EBC exacto) y puntuación de tiraje Cicerone.
2. **Laboratorio Cervecero «BrewLab» (`instalaciones.html`)**: Calculadora interactiva para lotes de 20 L que estima color real Morey RGB, ABV, IBU, OG/FG, detecta automáticamente el estilo BJCP, dibuja el radar sensorial en vivo y permite embotellar recetas en `localStorage`.
3. **Explorador + Duelo Sensorial VS (`catalogo.html`)**: Buscador instantáneo, filtro por familia y límite de ABV, valoración personal de `1–5` lúpulos y comparador cara a cara superponiendo polígonos SVG de dos cervezas.
4. **Tabla de Cata Global (`Flight 4×150 ml`)**: Cajón lateral accesible desde el `leftBar` en cualquiera de las 5 páginas, que muestra los 4 vasos con el color real de tus cervezas ordenadas según protocolo Cicerone y sincronizadas con la página de reservas.
5. **Sommelier de Maridaje & Agenda (`efemerides.html`)**: Recomendador dinámico según plato y carácter deseado, cuenta atrás en directo para el pinchado de barrica Bourbon y registro de asistencia a eventos.
6. **Plano SVG del Taproom (`visitas.html`)**: Selección visual de mesa haciendo clic sobre el mapa vectorial del local, presupuesto en vivo y generación de pase digital con código único.
