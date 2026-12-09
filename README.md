# Despliegue_Prueba — Observatorio Meridiano

Sitio web multipágina desarrollado exclusivamente con **HTML5 semántico** y **CSS3 moderno** (sin JavaScript), diseñado en torno a la temática de una estación astrofísica y de cartografía celeste en alta montaña (**Observatorio Meridiano · IAU J84**).

## Estructura del Proyecto

```text
.
├── index.html            # 00 · Portada principal, carta ecuatorial SVG y resumen de cielo
├── instalaciones.html    # 01 · Telescopios, óptica Ritchey-Chrétien, espectroscopía y radioastronomía
├── catalogo.html         # 02 · Catálogo celeste con filtro interactivo por categorías 100 % CSS
├── efemerides.html       # 03 · Anuario astronómico 2026–2027, cronología y guía (<details>)
├── visitas.html          # 04 · Reservas, formulario HTML5, perfil altimétrico y normativa lumínica
├── css/
│   └── styles.css        # Sistema de diseño, layout con LeftBar fija, responsive y componentes
└── assets/
    └── favicon.svg       # Emblema vectorial del observatorio
```

## Características Técnicas (Solo HTML + CSS)

- **Navegación lateral izquierda (`leftBar`)**: Barra lateral fija a altura completa en escritorio con numeración editorial, estado activo (`aria-current="page"`) y bloque de telemetría rápida; en pantallas móviles se transforma en un menú lateral deslizable con fondo de cierre (`backdrop`) controlado únicamente con CSS (`:checked`).
- **Filtrado sin JavaScript**: En `catalogo.html`, el filtrado entre *Nebulosas*, *Galaxias*, *Exoplanetas* y *Cúmulos* funciona con botones de radio accesibles y el selector moderno `:has()`.
- **Gráficos vectoriales integrados**: Esquemas ópticos, cartas de declinación, curvas de luz exoplanetarias y perfiles topográficos en SVG ligero.
- **Rutas relativas**: Preparado para desplegar directamente en cualquier servidor estático (GitHub Pages, Nginx, Apache, Netlify) o abrirse en local.
