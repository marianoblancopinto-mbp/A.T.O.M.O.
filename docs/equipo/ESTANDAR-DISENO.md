# Estándar de diseño

Reglas de diseño para todos los proyectos de Mariano (SDC, OpenNotes, Revista Alambre, Dónde y
Cuándo y los que vengan). Versión 1, 2026-12-14.

**Lo mantiene Iris**, la supervisora de los equipos. Las copias son idénticas: `taller/ESTANDAR-DISENO.md`
(vale para OpenNotes y Alambre), `SDC/docs/equipo/ESTANDAR-DISENO.md` y
`donde-y-cuando/docs/equipo/ESTANDAR-DISENO.md`. Ningún equipo edita su copia: si una regla no
cierra, abre un issue con la etiqueta `solicitud` y el título `[de <equipo>] estándar: …`, y lo
resuelve Iris en todas las copias a la vez.

## Por qué existe

Un programa que Mariano hizo con agentes para su trabajo fue bien recibido, pero el equipo que tenía
que continuarlo no pudo: era un solo bloque, sin separar la pantalla del resto, y no se podía pasar
a un servidor con varios usuarios sin rehacerlo. Los agentes, apurados por mostrar algo que
funcione, tienden a armar ese bloque. Estas reglas existen para que no vuelva a pasar.

Mariano no lee código. Por eso cada regla trae **cómo se verifica**: algo que cualquiera (o una
sesión de revisión) puede comprobar sin entender el código.

## Cómo se usa

- Cada sesión que diseña o cambia la estructura de un proyecto lee este archivo primero.
- Si una tarea obliga a romper una regla, la sesión para y lo dice a su lead. No la rompe "por esta
  vez".
- Si una regla no tiene sentido en un proyecto, se anota en las decisiones del proyecto (ADR o
  `DECISIONES.md`) por qué, y se avisa a Iris.
- Iris revisa los proyectos contra este estándar y deja lo que falta como tareas en su cola.

Hay dos niveles:

- **Siempre**: desde el primer día, aunque el proyecto lo use una sola persona en una sola PC.
- **Con usuarios o colaboradores**: desde que lo usa o lo escribe alguien además de Mariano.

## Reglas para siempre

**1. Lo que el programa sabe hacer va separado de la pantalla.**
- *Por qué:* así se prueba sin abrir la interfaz, se cambia la pantalla sin romper el resto, y pasar
  a una web o a un servidor es mudar piezas, no reescribir.
- *Cómo se verifica:* el núcleo (cálculos, reglas, formato de archivos) tiene tests que corren sin
  interfaz; la pantalla no lee ni escribe el disco por su cuenta, ni importa código del fondo.

**2. Un solo lugar decide qué se guarda.**
- *Por qué:* cuando dos partes escriben o listan el mismo dato, tarde o temprano se contradicen o
  se pierde algo.
- *Cómo se verifica:* para cada cosa que se guarda o se lista hay un archivo nombrado como su fuente
  única; un test guarda, vuelve a abrir y compara (ida y vuelta).

**3. Lo que la pantalla le pide al fondo está escrito y probado.**
- *Por qué:* esa lista de pedidos (una API, los canales entre ventana y proceso principal) es la
  línea por donde se separa el proyecto cuando el fondo se muda o lo hereda otro equipo.
- *Cómo se verifica:* la lista está en un archivo, y un test falla si el código y la lista no
  coinciden.

**4. Hay resultados de referencia para lo que no debe cambiar.**
- *Por qué:* un cambio de orden ("refactor") que cambia resultados no es un refactor, y sin una
  referencia nadie se entera.
- *Cómo se verifica:* hay salidas o archivos de referencia guardados y un test que los compara.
  Nunca se regeneran para que un test pase sin una decisión escrita.

**5. Las decisiones quedan escritas.**
- *Por qué:* la próxima sesión, o el próximo equipo, no estuvo cuando se decidió.
- *Cómo se verifica:* cada decisión sobre estructura, formato o reglas tiene número, fecha y
  motivo (ADR o `DECISIONES.md`). Una decisión aceptada no se reescribe: se reemplaza con otra.

**6. Los datos de los usuarios no van en el repo, y dónde se guardan es configuración.**
- *Por qué:* los datos crecen y son privados, y dónde viven cambia al pasar a un servidor.
- *Cómo se verifica:* ninguna carpeta de usuario ni ruta fija escrita en la lógica; un solo lugar
  de configuración dice dónde se guarda; correr el programa no deja archivos nuevos en el repo.
  El contenido que el proyecto publica (artículos, eventos del juego) no es dato de usuario y
  puede vivir en el repo.

**7. Los tests corren solos en cada PR.**
- *Por qué:* el merge es de Mariano y no lee código: el tilde verde del PR es su señal de que nada
  se rompió.
- *Cómo se verifica:* cada PR muestra los chequeos automáticos (GitHub Actions o similar), y esos
  chequeos incluyen los tests de las reglas 2, 3 y 4.

**8. Se puede levantar desde cero con lo que está escrito.**
- *Por qué:* otro desarrollador u otro equipo tiene que poder heredarlo.
- *Cómo se verifica:* el README dice cómo instalar, correr, probar y publicar, y una sesión nueva lo
  logra siguiendo sólo eso.

**9. Empezar simple.**
- *Por qué:* servidor, base de datos, cuentas de usuario y colas de trabajos cuestan mantenimiento
  aunque nadie los use.
- *Cómo se verifica:* cada una de esas piezas tiene una decisión escrita con la necesidad que la
  trajo (por ejemplo, SDC tiene una cola porque una simulación dura horas). Sin esa necesidad, no
  entran. Empezar simple no autoriza el bloque único: la regla 1 vale igual.

**10. Una sola plataforma hasta que haya usuarios.**
- *Por qué:* regla de Mariano (2026-12-14): *"let's not waste time on windows/linux cross
  compatibility at the very start of the project, we will work on it only if the platform is
  launched to actual users."*
- *Cómo se verifica:* no hay tareas abiertas por diferencias entre Windows y Linux; si aparece una,
  se anota en las notas del rol y se sigue.

## Reglas con usuarios o colaboradores

**11. Publicar no depende de la PC de nadie.**
- *Por qué:* si publicar es "guardar en mi carpeta y commitear", con dos autores se pisan.
- *Cómo se verifica:* publicar pasa por un camino compartido (un PR que alguien aprueba y un
  despliegue automático), que cualquier autor con permiso puede usar.

**12. Cada dato sabe de quién es.**
- *Por qué:* con varios usuarios hace falta separar lo de cada uno, y agregarlo después obliga a
  tocar todo.
- *Cómo se verifica:* lo guardado lleva dueño; el acceso pasa por un solo punto de identidad con un
  método genérico (no atado a la cuenta de una empresa).

**13. Cambiar cómo se guarda no rompe lo guardado.**
- *Por qué:* los usuarios tienen archivos viejos que tienen que seguir abriendo.
- *Cómo se verifica:* cada cambio de formato viene con su migración o su lector de versiones
  anteriores, y un test abre archivos de la versión previa.

**14. Funciona en las plataformas de los usuarios.**
- *Por qué:* es el momento en que la regla 10 se levanta.
- *Cómo se verifica:* los chequeos automáticos corren en las plataformas que usan los usuarios.

## Historia

- v1 (2026-12-14): primera versión, escrita por Iris a partir de las decisiones de SDC (D01, D02,
  D08, D09, D12, D14, D23, D28, D29) y de la revisión de OpenNotes y Alambre (taller ADR 018).
