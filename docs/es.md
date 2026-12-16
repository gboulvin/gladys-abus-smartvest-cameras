# ABUS Smartvest / caméras

Integración de las alarmas ABUS Smartvest y las cámaras ABUS, a través de la nube de ABUS.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **ABUS Smartvest / caméras** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca el correo y la contraseña de su cuenta de la app ABUS Smartvest. Deje la **Dirección de la API** con su valor por defecto salvo indicación contraria. El **Intervalo de actualización** fija la frecuencia de lectura de la nube (mínimo 60 s). Guarde y use **Probar la conexión**: indica cuántos detectores y cámaras se encontraron. Las credenciales solo sirven para hablar con la nube de ABUS y nunca se escriben en los registros.

## Uso

Abra la pestaña **Descubrimiento** para añadir los dispositivos:

- la **central**: un interruptor _Armada_, un interruptor _Modo casa_ (ambos apagados = desarmada), un indicador de solo lectura _Alarma_ y un indicador _Sabotaje_;
- cada **detector** (movimiento, apertura, humo): su estado, el sabotaje y la batería baja;
- cada **cámara**: su imagen, mostrada en el widget de cámara del panel y bajo demanda en el chat.

## Escenas y paneles

**Disparadores**: _Alarma activada_, _Modo de alarma cambiado_, _Sabotaje detectado_, _Detector activado_, con filtros y variables (zona, modo...). Se activan con un cambio visto al leer la nube, no en la primera lectura tras un arranque.

**Acciones**: _Establecer el modo de alarma_ (armada, casa, desarmada), _Actualizar el estado de la alarma_, _Capturar una imagen de cámara_. Un modo fijado desde Gladys no activa _Modo de alarma cambiado_, así que una escena nunca puede llamarse a sí misma.

**Widget**: _Estado de seguridad_ muestra el modo, la alarma y los detectores activados, con los botones Armar / Modo casa / Desarmar.

## Límites

ABUS no documenta su API de nube. La integración espera una API JSON con token (`POST /login`, `GET /installation`, `PUT /panel/mode`, `GET /cameras/<id>/snapshot`), aislada en `src/client.js`; aún no se ha verificado con una cuenta real. Todo pasa por la nube: no hay modo local ni flujo de vídeo continuo (solo imágenes, 150 KB como máximo).

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-abus-smartvest-cameras/issues).
