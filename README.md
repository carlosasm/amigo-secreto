# Amigo Secreto

Juego presencial para 5 o 6 personas y un anfitrión independiente. Basado en carlosasm/software-foundation v1.5.0, perfil web. React, TypeScript, Vite, Fastify y SQLite. No usa Firebase. El sorteo se hace por fuera y nadie tiene que registrar las respuestas verbales.

## Abrí la aplicación

Configurá una clave local en .env, excluida de Git. Usá el valor de HOST_PASSWORD para crear una sala. Conservá el archivo en privado. Para iniciar el servidor nuevamente desde esta carpeta, ejecutá `npm start` y abrí http://127.0.0.1:3000. Si ya está activo, abrí directamente el enlace.

Para una instalación limpia usá Node 22.16+ de la rama 22 o Node 24 y npm. Copiá .env.example como .env y asigná una clave privada larga a HOST_PASSWORD. Sin clave no se crean salas. Reiniciá el proceso después de cambiarla.

```sh
npm ci
npm run build
npm start
```

Para desarrollar, usá `npm run dev` y abrí http://127.0.0.1:5173. Mantené el servidor en el puerto 3000. La biblioteca editable está en src/server/modules/questions.json. Conservá al menos cinco preguntas distintas y recompilá después de editar.

## Cómo jugar

1. Elegí **Crear partida**, ingresá la clave y compartí el código, enlace o QR. Guardá el enlace para volver a entrar desde el mismo navegador. Para ensayar en una sola compu usá perfiles distintos, uno por persona. El QR local apunta a la misma máquina y no sirve desde otros teléfonos.
2. Revisá los nombres antes de iniciar. En cada turno, quien regala responde en voz alta. Abrí la votación después de escuchar cada pista. Se puede votar por uno mismo. El voto confirmado queda fijo. Esperá todos los votos para avanzar. Las barras al terminar la ronda muestran sospechas.
3. Registrá cada entrega real en el orden de las rondas. Verificá el nombre antes de confirmar. Cada acierto vale un punto. Los empates comparten posición. El máximo individual es 20 o 25 puntos según el grupo.
4. Para mirar sin participar, elegí **Pantalla pública** e ingresá el código.

Si se corta la conexión, esperá la sincronización automática o recargá la misma dirección. Cada navegador conserva una identidad anónima por sala en el almacenamiento local. No borrés los datos del sitio ni cambiés de navegador mientras jugás. Si alguien pierde su identidad de forma permanente, habrá que crear otra partida porque la votación espera a todos.

## Publicación con conexión móvil

Para Cloudflare Workers consultá [la guía de despliegue](edge/README.md). Para alojar la versión de Node seguí estos pasos.

Usá una sola instancia de Node con disco persistente. El servidor incluido autoriza las acciones y guarda votos privados. Un sistema de archivos efímero perdería las partidas. Con un servidor Linux que ya tenga Docker Compose y un proxy HTTPS podés hacer lo siguiente.

1. Copiá el proyecto sin .env, archivos SQLite, node_modules, dist ni work. Creá un .env en el servidor con un HOST_PASSWORD nuevo. Restringí el archivo a la cuenta administradora.
2. Desde esta carpeta corré `docker compose up -d --build`. El volumen games conserva /data/game.sqlite. No eliminés el volumen al actualizar. Otra opción es ejecutar los tres comandos de instalación con DB_PATH apuntando a un disco privado y persistente.
3. Apuntá el dominio a ese servidor. Configurá el proxy para servir la raíz completa por HTTPS hacia 127.0.0.1:3000, limitar solicitudes abusivas y no guardar en caché /api/. Con Caddy, el bloque de tu dominio debe incluir `reverse_proxy 127.0.0.1:3000`. Verificá que /api/health devuelva {"status":"ok"}.
4. Abrí el dominio público antes de crear la sala para que el QR tenga la dirección correcta. Ensayá una ronda con dos redes móviles distintas. Compartí el código solo con el grupo porque permite ver nombres y resultados.

El servidor borra salas tras siete días sin cambios, al iniciar y cada hora. Para respaldar la base, detené primero el proceso y copiá el archivo completo a un lugar privado. Para volver a una versión anterior, restaurá juntos la imagen y el respaldo correspondiente.

## Verificación

```sh
npx playwright install chromium
npm test
npm run test:integration
npm run test:e2e
npm run test:a11y
npm run lint
npm run typecheck
npm run build
npm run check:edge
```

La prueba opcional `npm run test:container` necesita Docker. Node puede mostrar una advertencia experimental de node:sqlite. Consultá docs/project para ver los límites de seguridad y operación.
