/* Guías detalladas de cada actividad y de cada fase.
   Los tiempos y cantidades son orientativos: ajústalos a tu equipo de riego
   (ver la "prueba del vaso" en la guía de riego). */
window.DETALLE = {
  manana: {
    cuando: 'Temprano, entre las 7:00 y las 10:00, antes de que suba el calor.',
    cuanto: 'Unos 5 a 10 mm de agua (5 a 10 L por m²; entre 115 y 230 L en tus 23 m²). Con aspersor suele ser 10 a 20 minutos por sector: calíbralo con la prueba del vaso.',
    pasos: [
      'Levanta una esquina del rollo: la tierra de abajo debe verse oscura y húmeda, no seca ni con barro suelto.',
      'Riega en lluvia fina y pareja, sin chorro directo que arrastre tierra ni levante las uniones.',
      'Pasa más tiempo por los bordes, las uniones y el pie de los muros: son lo primero que se seca.',
      'Al terminar, vuelve a mirar bajo una esquina: tierra húmeda a 2 o 3 cm de profundidad y sin charcos.',
      'Anota en el registro cómo estaba la tierra y el color del pasto.'
    ],
    revisar: [
      'Zonas con sombra: se secan más lento, no las encharques.',
      'Franja con sol directo (15:30 a 19:00): se seca más rápido y puede pedir más agua.',
      'Que los rollos no se hayan separado ni encogido en los bordes.'
    ],
    alerta: [
      'Charcos o pasto que "flota": riega menos tiempo o divide en dos pasadas.',
      'Esquinas que se enroscan o color grisáceo: falta agua, haz un riego corto de inmediato.',
      'Olor agrio o moho: riega menos y revisa el drenaje.'
    ]
  },
  repaso: {
    cuando: 'A las 15:00, justo antes de que llegue el sol directo (15:30 a 19:00).',
    cuanto: 'Muy corto: 3 a 5 minutos, apenas 1 a 2 mm. Es para refrescar la superficie, no para empapar.',
    pasos: [
      'Toca el pasto y la tierra: si la superficie ya está tibia o seca, hace falta el repaso.',
      'Moja con lluvia fina, concentrándote en la zona que recibirá sol de tarde.',
      'No sigas si ya se forman charcos: la idea es solo bajar la temperatura y mantener húmeda la capa superior.',
      'Marca la tarea y, si queda algo por regar, termina antes de las 19:00.'
    ],
    revisar: [
      'La máxima del día: con 21 °C o más el repaso toca; con menos es opcional.',
      'Bordes y uniones en la franja soleada.'
    ],
    alerta: [
      'Nunca regar después de las 19:00: el pasto pasa la noche húmedo y aparecen hongos.',
      'Si el pasto se ve grisáceo a media tarde, dale un riego corto aunque sea día fresco.'
    ]
  },
  largo: {
    cuando: 'En la mañana, entre las 7:00 y las 10:00. Se riega día por medio.',
    cuanto: 'Más agua y más espaciada que en la fase 1: unos 10 a 15 mm (230 a 345 L en tus 23 m²). Con aspersor suele ser 20 a 30 minutos por sector.',
    pasos: [
      'Riega despacio para que el agua baje y no corra por la superficie; si escurre, pausa 10 minutos y sigue.',
      'Meta: mojar la tierra hasta unos 5 a 8 cm. Compruébalo hundiendo un destornillador: debe entrar sin esfuerzo.',
      'Refuerza bordes y uniones al final.',
      'Anota en el registro el estado de la tierra y el color del pasto.'
    ],
    revisar: [
      'Si al día siguiente la superficie sigue húmeda, estás regando de más.',
      'Si los bordes se secan antes del siguiente riego, dales un riego corto localizado.'
    ],
    alerta: [
      'Pasto amarillento que no mejora: revisa si hay zonas encharcadas o muy secas.',
      'Antes de las 19:00 siempre.'
    ]
  },
  bordes: {
    cuando: 'Cualquier momento de la mañana; vuelve a mirar a las 15:00 si hace calor.',
    cuanto: 'No se riega, salvo un riego corto localizado de 2 a 3 minutos en lo que esté seco.',
    pasos: [
      'Recorre el perímetro y las uniones entre rollos con la mano: busca zonas secas, tibias o que se despegan.',
      'Levanta una esquina en 2 o 3 puntos: la tierra de abajo debe estar húmeda.',
      'Si algo está seco, riega solo ahí con lluvia fina, antes de las 19:00.',
      'Presiona suavemente las uniones abiertas para que vuelvan a tocar la tierra y quita cualquier maleza.'
    ],
    revisar: [
      'Bordes junto a muros, baldosas o tierra descubierta: son los que más se secan.',
      'La franja con sol de tarde.'
    ],
    alerta: [
      'Bordes grisáceos o enroscados: riego corto inmediato.',
      'Uniones abiertas con tierra a la vista: presiona y mantenlas húmedas.'
    ]
  },
  profundo: {
    cuando: 'En la mañana de lunes, miércoles y viernes.',
    cuanto: 'Riego profundo: unos 15 a 20 mm (345 a 460 L en tus 23 m²). Con aspersor suele ser 30 a 40 minutos por sector, en una o dos pasadas.',
    pasos: [
      'Riega en dos tandas si el agua escurre: la primera humedece y la segunda profundiza.',
      'Meta: mojar la tierra hasta unos 10 cm. Comprueba con un destornillador.',
      'Termina revisando bordes y uniones.',
      'Anota el registro del día.'
    ],
    revisar: [
      'Que el agua no se acumule en hundimientos: nivela con un poco de tierra de hoja si ves hoyos.',
      'Los días intermedios, mira bordes y color igual.'
    ],
    alerta: [
      'Con máximas sobre 28 °C o pasto grisáceo, un riego corto extra en un día intermedio es mejor que esperar.',
      'Nunca después de las 19:00.'
    ]
  },
  recup: {
    cuando: 'Hoy en la mañana, apenas puedas, y siempre antes de las 19:00.',
    cuanto: 'Como un riego largo: unos 10 a 15 mm (230 a 345 L en tus 23 m²), en una o dos pasadas para que no escurra.',
    pasos: [
      'Antes de regar, levanta una esquina: si la tierra de abajo está seca, riega de inmediato.',
      'Riega despacio y en dos tandas con 10 minutos de pausa, para que el agua se absorba.',
      'Refuerza bordes y uniones, que son lo que más sufre cuando falta un riego.',
      'Mañana vuelve al calendario normal; si la tierra sigue húmeda, riega más corto.'
    ],
    revisar: ['Esquinas enroscadas o color grisáceo.', 'Zonas con sol de tarde.'],
    alerta: ['No compenses con riegos de noche: nunca después de las 19:00.', 'Si ayer sí regaste, marca el riego en ese día y omite este.']
  },
  rescate: {
    cuando: 'Ahora mismo, siempre antes de las 19:00.',
    cuanto: 'Corto: 3 a 5 minutos (1 a 3 mm), o solo en las zonas secas, grisáceas o con calor.',
    pasos: [
      'Toca la tierra y levanta una esquina para confirmar que está seca.',
      'Moja con lluvia fina las zonas afectadas, sin empapar todo el pasto.',
      'Vuelve a mirar en un par de horas: el color debería mejorar.',
      'Anota el color y la tierra en el registro del día.'
    ],
    revisar: ['Bordes, uniones y franja con sol de 15:30 a 19:00.'],
    alerta: ['Si se ve grisáceo otra vez al día siguiente, sube el tiempo del riego normal.']
  },
  prueba: {
    cuando: 'Día 14 (28 nov), con el pasto seco en la superficie, a media mañana.',
    cuanto: 'No requiere agua.',
    pasos: [
      'Elige una esquina o un borde poco visible.',
      'Toma el rollo con ambas manos y tira suavemente hacia arriba.',
      'Si ofrece resistencia (no se levanta con facilidad), ya enraizó: puedes pasar a la fase 2.',
      'Si se levanta sin esfuerzo, no ha enraizado: devuélvelo a su lugar, presiona y sigue con riego diario unos días más.',
      'Anota el resultado en la nota del día.'
    ],
    revisar: ['Prueba en más de una esquina si tienes dudas.'],
    alerta: ['No tires fuerte: puedes cortar raíces nuevas.']
  },
  corte: {
    cuando: 'Día 16 (30 nov), en la tarde, con el pasto seco.',
    cuanto: 'No requiere agua; evita regar justo antes del corte.',
    pasos: [
      'Mide el pasto: debe tener entre 8 y 10 cm.',
      'Sube la cortadora a la altura máxima y comprueba que las cuchillas estén afiladas.',
      'Corta solo la punta (como máximo un tercio de la altura) y avanza en línea recta, sin giros bruscos.',
      'Recoge los recortes para que no tapen el pasto.',
      'Después del corte, vuelve a tu calendario de riego normal.'
    ],
    revisar: ['Que la cortadora no marque ni levante las uniones.'],
    alerta: [
      'No cortes con el pasto mojado: se arranca en vez de cortarse.',
      'Si mide menos de 8 cm, espera uno o dos días.'
    ]
  }
};

window.FASES_GUIA = {
  1: {
    objetivo: 'Que las raíces se peguen a la tierra. Todo el trabajo es mantener húmeda la capa de tierra bajo el rollo.',
    hacer: ['Riego diario en la mañana.', 'Repaso corto a las 15:00 si la máxima es de 21 °C o más.', 'Levantar una esquina cada tanto para ver la humedad.', 'Anotar tierra, color y lluvia.'],
    evitar: ['Pisar el pasto.', 'Regar después de las 19:00.', 'Dejar charcos.'],
    senales: ['Color amarillento leve al comienzo es normal.', 'Al día 14 el rollo debe oponer resistencia al tirarlo suave.']
  },
  2: {
    objetivo: 'Que las raíces profundicen. Se riega más largo pero más espaciado, para que busquen el agua hacia abajo.',
    hacer: ['Riego largo día por medio.', 'Los días sin riego, revisar bordes y uniones.', 'Primer corte el día 16, solo la punta.'],
    evitar: ['Volver al riego diario "por si acaso".', 'Pisar el pasto hasta el día 22.'],
    senales: ['Pasto verde parejo y firme.', 'Bordes que aguantan el día sin secarse.']
  },
  3: {
    objetivo: 'Dejar el pasto establecido con una rutina simple y sostenible.',
    hacer: ['Riego profundo lunes, miércoles y viernes.', 'Ya se puede pisar con cuidado.', 'Mantener altura de corte alta.'],
    evitar: ['Riego superficial diario.', 'Regar de noche.'],
    senales: ['El pasto aguanta los días sin riego sin ponerse grisáceo.', 'Crecimiento parejo.']
  }
};

window.GUIA_RIEGO = [
  'Prueba del vaso: deja un vaso recto (o una lata) sobre el pasto, riega 10 minutos y mide el agua acumulada. Cada milímetro equivale a 1 litro por m². Así sabes cuántos minutos necesitas para 5, 10 o 15 mm.',
  'Prueba del destornillador: hundir un destornillador largo; si entra fácil, la tierra está húmeda a esa profundidad.',
  'Tus 23 m² reciben unos 23 litros por cada milímetro de riego.'
];
