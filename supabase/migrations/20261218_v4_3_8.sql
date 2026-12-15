-- v4.3.8 · Interruptor general de las alertas de salidas sin registrar
-- Apagado: no se envía ningún aviso automático (correo, recordatorio ni WhatsApp por CallMeBot).
-- La configuración de horas, destinatarios y WhatsApp se conserva. Recepción sigue viendo las salidas pendientes.
-- Idempotente: se puede ejecutar más de una vez.

alter table public.configuracion
  add column if not exists alertas_salidas_habilitadas boolean not null default true;

grant update (alertas_salidas_habilitadas) on table public.configuracion to authenticated;

select alertas_salidas_habilitadas, alerta_salidas_activa, recordatorio_salidas_activo, salida_plazo_dias
  from public.configuracion where id = 1;
