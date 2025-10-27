function onFormSubmit(e) {
  var sheet = e.source.getActiveSheet();
  var responseRow = e.range.getRow();

  // Generar ID único
  var id = 'FL' + Date.now();
  sheet.getRange(responseRow, 9).setValue(id); // Columna I

  // Establecer estado inicial
  sheet.getRange(responseRow, 10).setValue('PENDIENTE'); // Columna J

  // Obtener datos del formulario
  var timestamp = e.values[0];
  var correo = e.values[1];
  var nombre = e.values[2];
  var telefono = e.values[3];
  var direccion = e.values[4];
  var fechaEntrega = e.values[5];
  var franjaHoraria = e.values[6];
  var descripcion = e.values[7];

  // Enviar correo a fleteros
  enviarCorreoFleteros(id, correo, nombre, telefono, direccion, fechaEntrega, franjaHoraria, descripcion);
}

function enviarCorreoFleteros(id, clienteCorreo, clienteNombre, clienteTelefono, direccion, fechaEntrega, franjaHoraria, descripcion) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var fleterosSheet = ss.getSheetByName('Fleteros');

  if (!fleterosSheet) {
    Logger.log('No se encontró la hoja "Fleteros"');
    return;
  }

  var data = fleterosSheet.getDataRange().getValues();

  // Reemplazá esta URL con la de tu implementación desplegada
  var deployedUrl = 'https://script.google.com/macros/s/AKfycbyiHfa2QeaGfPYlljbxdmbrjM6DoZVd10QcgVaMuDjVRdUU8qFnvKmHqol_oJ96OQfsrw/exec';

  var fechaFormateada = '';
  if (fechaEntrega) {
    try {
      var fecha = new Date(fechaEntrega);
      fechaFormateada = fecha.toLocaleDateString('es-ES', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      fechaFormateada = fechaEntrega.toString();
    }
  }

  var subject = 'CargaYa - Nueva Solicitud de Flete #' + id;

  for (var i = 1; i < data.length; i++) {
    var fleteroNombre = data[i][0];
    var fleteroCorreo = data[i][1];

    if (fleteroCorreo) {
      // SOLUCIÓN ALTERNATIVA: Guardar temporalmente la información del fletero en PropertiesService
      var cacheKey = 'fletero_' + id + '_' + fleteroCorreo.replace('@', '_at_').replace('.', '_dot_');
      var fleteroInfo = {
        email: fleteroCorreo,
        nombre: fleteroNombre,
        timestamp: Date.now()
      };
      PropertiesService.getScriptProperties().setProperty(cacheKey, JSON.stringify(fleteroInfo));
      
      // CORRECCIÓN: Incluir el email del fletero en la URL para identificarlo correctamente
      var acceptUrl = `${deployedUrl}?action=aceptar&id=${id}&fletero=${encodeURIComponent(fleteroCorreo)}`;
      
      Logger.log('URL generada para ' + fleteroNombre + ': ' + acceptUrl);
      
      var body = `
        <div style="font-family: Arial, sans-serif; font-size: 16px; color: #333; padding: 20px; line-height: 1.6;">
          <h2 style="font-size: 24px; color: #2c3e50;">🚚 Nueva Solicitud de Flete</h2>
          
          <p><strong>ID del Flete:</strong> ${id}</p>
          <p><strong>Cliente:</strong> ${clienteNombre}</p>
          <p><strong>Teléfono:</strong> ${clienteTelefono}</p>
          <p><strong>Dirección de entrega:</strong> ${direccion}</p>
          <p><strong>Fecha de entrega:</strong> ${fechaFormateada}</p>
          <p><strong>Franja horaria:</strong> ${franjaHoraria}</p>
          <p><strong>Descripción:</strong> ${descripcion}</p>

          <div style="text-align: center; margin: 30px 0;">
            <a href="${acceptUrl}" style="display: inline-block; background-color: #27ae60; color: white; padding: 14px 28px; font-size: 16px; text-decoration: none; border-radius: 6px;">
              ✅ ACEPTAR FLETE
            </a>
          </div>

          <p style="font-style: italic; color: #7f8c8d;">El primer fletero en aceptar se quedará con el flete.</p>
        </div>
      `;

      try {
        MailApp.sendEmail({
          to: fleteroCorreo,
          subject: subject,
          htmlBody: body
        });
      } catch (error) {
        Logger.log('Error enviando correo a ' + fleteroCorreo + ': ' + error);
      }
    }
  }
}

function doGet(e) {
  try {
    console.log('doGet llamado con parámetros:', e.parameter);
    
    // DEBUG: Loggear todos los parámetros recibidos
    Logger.log('=== DEBUG doGet ===');
    Logger.log('Todos los parámetros: ' + JSON.stringify(e.parameter));
    if (e.parameter) {
      Logger.log('action: ' + e.parameter.action);
      Logger.log('id: ' + e.parameter.id);
      Logger.log('fletero: ' + e.parameter.fletero);
    }
    
    // Manejar parámetros de URL para aceptar flete
    if (e.parameter && e.parameter.action === 'aceptar' && e.parameter.id) {
      // CORRECCIÓN: Obtener el email del fletero desde los parámetros de la URL
      var fleteroEmail = e.parameter.fletero || null;
      Logger.log('Llamando aceptarFlete con ID: ' + e.parameter.id + ' y email: ' + fleteroEmail);
      return aceptarFlete(e.parameter.id, fleteroEmail);
    }
    
    // Mostrar la interfaz principal
    return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('Pedidos de Flete - CargaYa')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (error) {
    console.error('Error en doGet:', error);
    return HtmlService.createHtmlOutput('<h1>Error del sistema</h1><p>' + error.message + '</p>');
  }
}

function obtenerDatosPedidos() {
  try {
    console.log('Iniciando obtenerDatosPedidos...');
    
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Respuestas de formulario');
    
    if (!sheet) {
      console.error('No se encontró la hoja "Respuestas de formulario"');
      throw new Error('No se encontró la hoja "Respuestas de formulario"');
    }
    
    const data = sheet.getDataRange().getValues();
    console.log('Datos raw obtenidos:', data.length, 'filas');
    
    if (data.length <= 1) {
      console.log('No hay datos (solo encabezados o hoja vacía)');
      return [];
    }
    
    // Eliminar encabezado
    data.shift();
    
    const pedidos = data.map((row, index) => {
      try {
        return {
          fecha: row[0] || '',
          correo: row[1] || '',
          nombre: row[2] || '',
          telefono: row[3] || '',
          direccion: row[4] || '',
          fechaEntrega: row[5] || '',
          franjaHoraria: row[6] || '',
          descripcion: row[7] || '',
          id: row[8] || '',
          estado: row[9] || 'PENDIENTE',
          fletero: row[10] || ''
        };
      } catch (error) {
        console.error('Error procesando fila', index, ':', error);
        return null;
      }
    }).filter(pedido => pedido !== null && pedido.nombre); // Filtrar nulls y pedidos sin nombre
    
    console.log('Pedidos procesados:', pedidos.length);
    return pedidos;
    
  } catch (error) {
    console.error('Error en obtenerDatosPedidos:', error);
    throw new Error('Error al obtener datos: ' + error.message);
  }
}

function aceptarFlete(id, fleteroEmailParam) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var responseSheet = ss.getSheetByName('Respuestas de formulario');
    var fleterosSheet = ss.getSheetByName('Fleteros');

    // DEBUG: Loggear todos los parámetros recibidos
    Logger.log('=== DEBUG aceptarFlete ===');
    Logger.log('ID recibido: ' + id);
    Logger.log('fleteroEmailParam recibido: ' + fleteroEmailParam);
    Logger.log('Session.getActiveUser().getEmail(): ' + Session.getActiveUser().getEmail());

    // CORRECCIÓN: Usar el email del parámetro si está disponible, sino usar Session
    var fleteroEmail = fleteroEmailParam || Session.getActiveUser().getEmail();
    
    Logger.log('fleteroEmail inicial: ' + fleteroEmail);
    
    // SOLUCIÓN ALTERNATIVA: Si no tenemos email, buscar en caché
    if (!fleteroEmail || fleteroEmail.trim() === '') {
      Logger.log('Buscando información del fletero en caché...');
      var properties = PropertiesService.getScriptProperties();
      var allKeys = properties.getKeys();
      
      for (var key of allKeys) {
        if (key.startsWith('fletero_' + id + '_')) {
          try {
            var fleteroInfo = JSON.parse(properties.getProperty(key));
            if (fleteroInfo && fleteroInfo.email) {
              fleteroEmail = fleteroInfo.email;
              Logger.log('Email del fletero encontrado en caché: ' + fleteroEmail);
              break;
            }
          } catch (e) {
            Logger.log('Error parseando información del caché: ' + e);
          }
        }
      }
    }
    
    Logger.log('fleteroEmail final: ' + fleteroEmail);
    
    // Validar que tenemos un email
    if (!fleteroEmail || fleteroEmail.trim() === '') {
      Logger.log('ERROR: No se pudo obtener el email del fletero ni del parámetro ni del caché');
      return crearHtmlElegante(`
        <div style="font-family: Arial, sans-serif; font-size: 16px; color: #333; padding: 20px; line-height: 1.6;">
          <h2>Error de autenticación</h2>
          <p>No se pudo identificar tu email. Por favor, intenta nuevamente o contacta al administrador.</p>
          <p><strong>Debug info:</strong></p>
          <ul>
            <li>fleteroEmailParam = "${fleteroEmailParam}"</li>
            <li>Session email = "${Session.getActiveUser().getEmail()}"</li>
            <li>fleteroEmail final = "${fleteroEmail}"</li>
            <li>ID del flete = "${id}"</li>
          </ul>
        </div>
      `);
    }

    var fleteroNombre = '';
    var fleteroTelefono = '';
    var clienteCorreo = '';
    var clienteNombre = '';

    var fleterosData = fleterosSheet.getDataRange().getValues();
    for (var i = 1; i < fleterosData.length; i++) {
      if (fleterosData[i][1] === fleteroEmail) {
        fleteroNombre = fleterosData[i][0];
        fleteroTelefono = fleterosData[i][2];
        break;
      }
    }

    if (!fleteroNombre) {
      return crearHtmlElegante(`
        <div style="font-family: Arial, sans-serif; font-size: 16px; color: #333; padding: 20px; line-height: 1.6;">
          <h2>Fletero no encontrado</h2>
          <p>Tu email (<strong>${fleteroEmail}</strong>) no está registrado en la base de datos de fleteros.</p>
          <p>Contactá al administrador para ser registrado.</p>
        </div>
      `);
    }

    var data = responseSheet.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (data[i][8] === id) {
        var estado = data[i][9];

        if (estado === 'ACEPTADO') {
          return crearHtmlElegante(`
            <h2>Flete ya fue aceptado</h2>
            <p>Este flete ya fue aceptado por otro fletero.</p>
            <p><strong>ID del flete:</strong> ${id}</p>
          `);
        }

        // Actualizar estado y fletero en la hoja
        responseSheet.getRange(i + 1, 10).setValue('ACEPTADO');
        responseSheet.getRange(i + 1, 11).setValue(fleteroNombre);
        
        // Limpiar caché para este flete (ya no es necesario)
        var properties = PropertiesService.getScriptProperties();
        var allKeys = properties.getKeys();
        for (var cacheKey of allKeys) {
          if (cacheKey.startsWith('fletero_' + id + '_')) {
            properties.deleteProperty(cacheKey);
            Logger.log('Eliminado del caché: ' + cacheKey);
          }
        }

        // Obtener datos del pedido
        clienteCorreo = data[i][1];
        clienteNombre = data[i][2];
        var clienteTelefono = data[i][3];
        var direccion = data[i][4];
        var fechaEntrega = data[i][5];
        var franjaHoraria = data[i][6];
        var descripcion = data[i][7];

        // Enviar confirmación al cliente
        enviarConfirmacionCliente(
          clienteCorreo,
          clienteNombre,
          fleteroNombre,
          fleteroTelefono,
          id,
          fechaEntrega,
          franjaHoraria,
          descripcion
        );

        // CORRECCIÓN: Enviar confirmación al fletero - ahora con el email correcto
        // Primero verificar que tenemos todos los datos necesarios
        Logger.log('Datos para enviar confirmación al fletero:');
        Logger.log('fleteroEmail: ' + fleteroEmail);
        Logger.log('fleteroNombre: ' + fleteroNombre);
        Logger.log('id: ' + id);
        
        if (fleteroEmail && fleteroEmail.trim() !== '') {
          try {
            enviarConfirmacionFletero(
              fleteroEmail,
              fleteroNombre,
              id,
              clienteNombre,
              clienteTelefono,
              direccion,
              fechaEntrega,
              franjaHoraria,
              descripcion
            );
            Logger.log('Confirmación al fletero enviada exitosamente');
          } catch (errorConfirmacion) {
            Logger.log('Error enviando confirmación al fletero: ' + errorConfirmacion);
            // No detener el proceso por este error, solo loggearlo
          }
        } else {
          Logger.log('ADVERTENCIA: No se pudo enviar confirmación al fletero porque el email está vacío');
        }

        return crearHtmlElegante(`
          <h2 style="color: #4CAF50;">¡Flete Aceptado Exitosamente!</h2>
          <p><strong>ID del Flete:</strong> ${id}</p>
          <p><strong>Fletero:</strong> ${fleteroNombre}</p>
          <p><strong>Email del Fletero:</strong> ${fleteroEmail}</p>
          <p><strong>Estado:</strong> ACEPTADO</p>
          <hr>
          <p>Se ha enviado una confirmación al cliente con tus datos de contacto.</p>
          <p>También recibirás un correo de confirmación con todos los detalles del pedido.</p>
          <p style="color: #666; font-size: 12px;">Podés cerrar esta ventana.</p>
        `);
      }
    }

    return crearHtmlElegante(`
      <h2>Flete no encontrado</h2>
      <p>No se encontró un flete con el ID: <strong>${id}</strong></p>
      <p>Verificá que el enlace sea correcto.</p>
    `);
  } catch (error) {
    console.log('Error en aceptarFlete:', error);
    return crearHtmlElegante(`
      <h2>Error del sistema</h2>
      <p>Ha ocurrido un error al procesar la solicitud:</p>
      <p><code>${error.message}</code></p>
      <p><strong>ID del flete:</strong> ${id}</p>
      <p><strong>Email del fletero:</strong> ${fleteroEmailParam || 'No especificado'}</p>
    `);
  }
}

// FUNCIÓN CORREGIDA: Enviar confirmación al fletero que acepta el pedido
function enviarConfirmacionFletero(fleteroEmail, fleteroNombre, id, clienteNombre, clienteTelefono, direccion, fechaEntrega, franjaHoraria, descripcion) {
  try {
    // CORRECCIÓN: Validar que tenemos un email antes de enviar
    if (!fleteroEmail || fleteroEmail.trim() === '') {
      Logger.log('Error: fleteroEmail está vacío o es null');
      throw new Error('Email del fletero no especificado');
    }

    var fechaFormateada = '';
    if (fechaEntrega) {
      try {
        var fecha = new Date(fechaEntrega);
        fechaFormateada = fecha.toLocaleDateString('es-AR', {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
          year: 'numeric'
        });
      } catch (error) {
        fechaFormateada = fechaEntrega.toString();
      }
    }

    // Correo nuevo independiente
    var subject = 'CargaYa - Confirmación de Flete Aceptado #' + id;
    
    var body = `
      <div style="font-family: Arial, sans-serif; font-size: 16px; color: #333; padding: 20px; line-height: 1.6;">
        <h2 style="font-size: 24px; color: #27ae60;">✅ ¡Flete Confirmado!</h2>
        
        <p>Hola <strong>${fleteroNombre}</strong>,</p>
        
        <p style="background-color: #d4edda; border: 1px solid #c3e6cb; border-radius: 5px; padding: 15px; color: #155724;">
          <strong>¡Felicitaciones!</strong> Has aceptado exitosamente el flete <strong>#${id}</strong>
        </p>

        <h3 style="color: #2c3e50;">📋 Datos del Cliente y Pedido:</h3>
        <div style="background-color: #f8f9fa; border-left: 4px solid #27ae60; padding: 15px; margin: 15px 0;">
          <p><strong>🆔 ID del Flete:</strong> ${id}</p>
          <p><strong>👤 Cliente:</strong> ${clienteNombre}</p>
          <p><strong>📞 Teléfono del Cliente:</strong> ${clienteTelefono}</p>
          <p><strong>📍 Dirección de Entrega:</strong> ${direccion}</p>
          <p><strong>📅 Fecha de Entrega:</strong> ${fechaFormateada}</p>
          <p><strong>⏰ Franja Horaria:</strong> ${franjaHoraria}</p>
          <p><strong>📦 Descripción de la Carga:</strong> ${descripcion}</p>
        </div>

        <h3 style="color: #2c3e50;">📝 Próximos Pasos:</h3>
        <ol style="background-color: #fff3cd; border: 1px solid #ffeaa7; border-radius: 5px; padding: 15px; color: #856404;">
          <li><strong>Contactá al cliente</strong> al teléfono <strong>${clienteTelefono}</strong> para coordinar detalles</li>
          <li><strong>Confirmá la dirección exacta</strong> y puntos de referencia</li>
          <li><strong>Acordá el horario específico</strong> dentro de la franja: ${franjaHoraria}</li>
          <li><strong>Verificá los detalles de la carga</strong> y cualquier requerimiento especial</li>
        </ol>

        <div style="background-color: #e3f2fd; border: 1px solid #bbdefb; border-radius: 5px; padding: 15px; margin: 20px 0;">
          <p style="margin: 0; color: #1565c0;">
            <strong>💡 Recordatorio:</strong> El cliente ya recibió tus datos de contacto y está esperando tu llamada para coordinar la entrega.
          </p>
        </div>

        <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
        
        <p style="color: #666; font-size: 14px; text-align: center;">
          Gracias por formar parte de <strong>CargaYa</strong><br>
          <em>Conectando cargas con fleteros de confianza</em>
        </p>
      </div>
    `;

    Logger.log('Enviando confirmación al fletero: ' + fleteroEmail);
    
    MailApp.sendEmail({
      to: fleteroEmail,
      subject: subject,
      htmlBody: body
    });
    
    Logger.log('Confirmación enviada exitosamente al fletero: ' + fleteroEmail);
    
  } catch (error) {
    Logger.log('Error enviando confirmación al fletero: ' + error);
    throw error; // Re-lanzar el error para que se muestre en el debug
  }
}

function crearHtmlElegante(contenidoHTML) {
  return HtmlService.createHtmlOutput(`
    <div style="font-family: Arial, sans-serif; font-size: 16px; color: #333; max-width: 600px; margin: 50px auto; padding: 30px; border: 1px solid #ddd; border-radius: 8px; line-height: 1.6;">
      ${contenidoHTML}
    </div>
  `);
}

function enviarConfirmacionCliente(clienteCorreo, clienteNombre, fleteroNombre, fleteroTelefono, id, fechaEntrega, franjaHoraria, descripcion) {
  var subject = 'CargaYa - Tu flete ha sido aceptado #' + id;

  var fechaFormateada = '';
  try {
    var fecha = new Date(fechaEntrega);
    fechaFormateada = fecha.toLocaleDateString('es-AR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  } catch (e) {
    fechaFormateada = fechaEntrega;
  }

  var body = `
    <h2>¡Tu flete ha sido aceptado!</h2>
    <p>Hola ${clienteNombre},</p>
    <p>Tu solicitud de flete <strong>#${id}</strong> ha sido aceptada.</p>

    <h3>📝 Detalles del Pedido:</h3>
    <p><strong>📅 Fecha de entrega:</strong> ${fechaFormateada}</p>
    <p><strong>⏰ Franja horaria:</strong> ${franjaHoraria}</p>
    <p><strong>📦 Descripción de la carga:</strong> ${descripcion}</p>

    <h3>🚚 Datos del Fletero:</h3>
    <p><strong>👤 Nombre:</strong> ${fleteroNombre}</p>
    <p><strong>📞 Teléfono:</strong> ${fleteroTelefono}</p>

    <p>El fletero se pondrá en contacto contigo para coordinar los detalles.</p>

    <p>Gracias por usar <strong>CargaYa</strong>.</p>
  `;

  try {
    MailApp.sendEmail({
      to: clienteCorreo,
      subject: subject,
      htmlBody: body
    });
  } catch (error) {
    Logger.log('Error enviando confirmación al cliente: ' + error);
  }
}

// Función para crear el trigger automáticamente
function setupTrigger() {
  ScriptApp.newTrigger('onFormSubmit')
    .forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet())
    .onFormSubmit()
    .create();
}

// Función de debug para probar manualmente
function testObtenerDatos() {
  try {
    var datos = obtenerDatosPedidos();
    console.log('Test - Datos obtenidos:', datos);
    return datos;
  } catch (error) {
    console.error('Test - Error:', error);
    return error.message;
  }
}

// FUNCIÓN DE DEBUG ADICIONAL: Para probar el envío de confirmación al fletero
function testEnviarConfirmacionFletero() {
  try {
    // Datos de prueba
    var fleteroEmail = 'test@example.com'; // Cambiá por un email real para probar
    var fleteroNombre = 'Juan Pérez';
    var id = 'FL123456789';
    var clienteNombre = 'María García';
    var clienteTelefono = '+54 11 1234-5678';
    var direccion = 'Av. Corrientes 1234, CABA';
    var fechaEntrega = new Date();
    var franjaHoraria = '9:00 - 12:00';
    var descripcion = 'Electrodomésticos varios';
    
    enviarConfirmacionFletero(
      fleteroEmail,
      fleteroNombre,
      id,
      clienteNombre,
      clienteTelefono,
      direccion,
      fechaEntrega,
      franjaHoraria,
      descripcion
    );
    
    Logger.log('Test de envío de confirmación al fletero ejecutado exitosamente');
    return 'Test ejecutado exitosamente';
    
  } catch (error) {
    Logger.log('Error en test de confirmación al fletero: ' + error);
    return 'Error: ' + error.message;
  }
}

// FUNCIÓN DE DEBUG: Para probar la URL generada
function testGenerarURL() {
  var id = 'FL123456789';
  var fleteroCorreo = 'test@example.com';
  var deployedUrl = 'https://script.google.com/macros/s/AKfycbyiHfa2QeaGfPYlljbxdmbrjM6DoZVd10QcgVaMuDjVRdUU8qFnvKmHqol_oJ96OQfsrw/exec';
  
  var acceptUrl = `${deployedUrl}?action=aceptar&id=${id}&fletero=${encodeURIComponent(fleteroCorreo)}`;
  
  Logger.log('URL generada: ' + acceptUrl);
  Logger.log('Email codificado: ' + encodeURIComponent(fleteroCorreo));
  
  return acceptUrl;
}

// FUNCIÓN DE DEBUG: Simular doGet con parámetros
function testDoGetConParametros() {
  var mockEvent = {
    parameter: {
      action: 'aceptar',
      id: 'FL123456789',
      fletero: 'test@example.com'
    }
  };
  
  Logger.log('Simulando doGet con parámetros: ' + JSON.stringify(mockEvent.parameter));
  
  try {
    var result = doGet(mockEvent);
    Logger.log('Resultado de doGet: ' + result.getContent());
    return result;
  } catch (error) {
    Logger.log('Error en testDoGetConParametros: ' + error);
    return error.message;
  }
}

// FUNCIÓN DE DEBUG: Ver todos los datos en caché
function verCacheFletes() {
  var properties = PropertiesService.getScriptProperties();
  var allKeys = properties.getKeys();
  
  Logger.log('=== CACHÉ DE FLETEROS ===');
  for (var key of allKeys) {
    if (key.startsWith('fletero_')) {
      try {
        var value = properties.getProperty(key);
        Logger.log(key + ': ' + value);
      } catch (e) {
        Logger.log(key + ': ERROR - ' + e);
      }
    }
  }
}

// FUNCIÓN DE LIMPIEZA: Limpiar caché antiguo (más de 24 horas)
function limpiarCacheAntiguo() {
  var properties = PropertiesService.getScriptProperties();
  var allKeys = properties.getKeys();
  var now = Date.now();
  var oneDayMs = 24 * 60 * 60 * 1000; // 24 horas en milisegundos
  
  var eliminados = 0;
  
  for (var key of allKeys) {
    if (key.startsWith('fletero_')) {
      try {
        var fleteroInfo = JSON.parse(properties.getProperty(key));
        if (fleteroInfo && fleteroInfo.timestamp) {
          if (now - fleteroInfo.timestamp > oneDayMs) {
            properties.deleteProperty(key);
            eliminados++;
            Logger.log('Eliminado del caché: ' + key);
          }
        }
      } catch (e) {
        // Si hay error parseando, eliminar la entrada corrupta
        properties.deleteProperty(key);
        eliminados++;
        Logger.log('Eliminada entrada corrupta del caché: ' + key);
      }
    }
  }
  
  Logger.log('Limpieza completada. Entradas eliminadas: ' + eliminados);
  return eliminados;
}