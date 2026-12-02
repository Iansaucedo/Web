'use client';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Cabecera, Carga, Vacio } from '../../../components/Comunes';
import { ChipEstado } from '../../../components/ChipEstado';
import { useSesion } from '../../../components/Sesion';
import { api } from '../../../lib/api';
import { useAccion, useDatos, useListado } from '../../../lib/hooks';
import { Paginacion } from '../../../components/Paginacion';
import { dia, diaLargo, hora, hoy, sumarDias, cuantos } from '../../../lib/formato';
import type { DiaDisponible, Lista, ReservaMultiple, Vehiculo } from '../../../lib/tipos';
import type { Tono } from '../../../theme';

const ESTADO: Record<ReservaMultiple['estado'], { texto: string; tono: Tono }> = {
  EN_ESPERA: { texto: 'En espera', tono: 'aviso' },
  HUECO_OFRECIDO: { texto: 'Hueco ofrecido', tono: 'exito' },
  CONVERTIDA: { texto: 'Citas creadas', tono: 'info' },
  CANCELADA: { texto: 'Cancelada', tono: 'neutro' },
};

const MENSAJE = { aceptar: 'Citas creadas', 'rechazar-oferta': 'Día rechazado. El taller te ofrecerá otro', cancelar: 'Reserva cancelada' } as const;

export default function Reservas() {
  const { usuario } = useSesion();
  // Para elegir: hasta 100 vehículos (una flota mayor tendría que buscar; la API no deja pedir más de una vez).
  const vehiculos = useDatos<Lista<Vehiculo>>('/vehiculos?porPagina=100');
  const reservas = useListado<ReservaMultiple>('/reservas-multiples', {}, { porPagina: 10, orden: 'creadaEn', dir: 'desc' });
  const desde = sumarDias(hoy(), 1);
  const dias = useDatos<{ dias: DiaDisponible[] }>(`/disponibilidad?desde=${desde}&hasta=${sumarDias(desde, 20)}`);
  const [sel, setSel] = useState<string[]>([]);
  const [fechas, setFechas] = useState<string[]>([]);
  const enviar = useAccion();
  const accion = useAccion();

  if (usuario.cliente?.tipo !== 'EMPRESA') {
    return (
      <>
        <Cabecera titulo="Reserva múltiple" />
        <Alert severity="info">La reserva de varios vehículos es para empresas.</Alert>
      </>
    );
  }

  const pedir = async () => {
    const ok = await enviar.ejecutar((clave) => api.post('/reservas-multiples', { vehiculoIds: sel, fechasPreferidas: fechas }, { claveIdempotencia: clave }), 'Solicitud enviada. Te avisaremos cuando haya hueco');
    if (ok) {
      setSel([]);
      setFechas([]);
      void reservas.recargar();
    }
  };
  const actuar = async (r: ReservaMultiple, que: 'aceptar' | 'rechazar-oferta' | 'cancelar') => {
    await accion.ejecutar(() => api.post(`/reservas-multiples/${r.id}/${que}`), MENSAJE[que]);
    void reservas.recargar();
  };

  return (
    <>
      <Cabecera titulo="Reserva múltiple" subtitulo="Trae varios vehículos el mismo día. El taller busca un hueco para todos entre tus fechas preferidas." />
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6">Nueva solicitud</Typography>
          <Carga {...vehiculos}>
            {(v) => (
              <FormGroup aria-label="Vehículos" sx={{ my: 1 }}>
                {v.datos.map((x) => (
                  <FormControlLabel key={x.id} control={<Checkbox checked={sel.includes(x.id)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, x.id] : s.filter((y) => y !== x.id)))} />} label={`${x.marca} ${x.modelo} · ${x.matricula}`} />
                ))}
              </FormGroup>
            )}
          </Carga>
          <Typography variant="body2" color="text.secondary" id="fechas-preferidas-label" sx={{ mb: 1 }}>Fechas preferidas (hasta 5)</Typography>
          <Box role="group" aria-labelledby="fechas-preferidas-label" sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {dias.datos?.dias.filter((d) => d.laborable).map((d) => {
              const selFecha = fechas.includes(d.fecha);
              return (
                <Chip
                  key={d.fecha}
                  label={dia(d.fecha)}
                  color={selFecha ? 'primary' : 'default'}
                  variant={selFecha ? 'filled' : 'outlined'}
                  aria-pressed={selFecha}
                  disabled={!selFecha && fechas.length >= 5}
                  onClick={() => setFechas((f) => (selFecha ? f.filter((x) => x !== d.fecha) : f.length < 5 ? [...f, d.fecha] : f))}
                />
              );
            })}
          </Box>
          {enviar.error && <Alert severity="error" sx={{ mt: 2 }}>{enviar.error}</Alert>}
          <Button variant="contained" sx={{ mt: 2 }} disabled={sel.length < 2 || !fechas.length || enviar.ocupado} onClick={pedir}>
            Enviar solicitud ({cuantos(sel.length, 'vehículo', 'vehículos')})
          </Button>
        </CardContent>
      </Card>

      <Typography variant="h5" component="h2" sx={{ mb: 2 }}>Tus solicitudes</Typography>
      {accion.error && <Alert severity="error" sx={{ mb: 2 }}>{accion.error}</Alert>}
      <Carga {...reservas}>
        {(r) =>
          r.datos.length ? (
            <Stack spacing={1.5}>
              {r.datos.map((x) => (
                <Card key={x.id} data-testid="reserva">
                  <CardContent sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Box sx={{ flex: 1, minWidth: 220 }}>
                      <Typography sx={{ fontWeight: 500 }}>{x.codigo} · {cuantos(x.vehiculos.length, 'vehículo', 'vehículos')}</Typography>
                      <Typography variant="body2" color="text.secondary">{x.vehiculos.map((v) => v.matricula).join(', ')}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {x.fechaOfrecida ? `Día ofrecido: ${diaLargo(x.fechaOfrecida)} · llegadas a las ${x.franjasOfrecidas.map(hora).join(', ')}` : `Prefieres: ${x.fechasPreferidas.map(dia).join(' · ')}`}
                      </Typography>
                    </Box>
                    <ChipEstado {...ESTADO[x.estado]} />
                    {x.estado === 'HUECO_OFRECIDO' && <Button variant="contained" disabled={accion.ocupado} onClick={() => actuar(x, 'aceptar')}>Aceptar el día</Button>}
                    {x.estado === 'HUECO_OFRECIDO' && <Button disabled={accion.ocupado} onClick={() => actuar(x, 'rechazar-oferta')}>Rechazar</Button>}
                    {(x.estado === 'EN_ESPERA' || x.estado === 'HUECO_OFRECIDO') && <Button disabled={accion.ocupado} onClick={() => actuar(x, 'cancelar')}>Cancelar</Button>}
                  </CardContent>
                </Card>
              ))}
            </Stack>
          ) : (
            <Vacio titulo="No tienes solicitudes" />
          )
        }
      </Carga>
      {Boolean(reservas.datos?.total) && <Paginacion listado={reservas} nombre={['solicitud', 'solicitudes']} ordenes={[{ valor: 'creadaEn', texto: 'Fecha', dir: 'desc' }, { valor: 'estado', texto: 'Estado' }]} />}
    </>
  );
}
