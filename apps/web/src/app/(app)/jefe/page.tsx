'use client';
import Link from 'next/link';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid2';
import Typography from '@mui/material/Typography';
import { Cabecera, Carga } from '../../../components/Comunes';
import { ChipEstado } from '../../../components/ChipEstado';
import { useDatos } from '../../../lib/hooks';
import { ESTADO_ORDEN, diaLargo, hoy } from '../../../lib/formato';
import type { Cita, Correccion, DiaDisponible, Lista, Paginada, Pedido, Puesto, ReservaMultiple } from '../../../lib/tipos';

function Kpi({ titulo, valor, enlace, aviso }: { titulo: string; valor: string | number; enlace: string; aviso?: boolean }) {
  return (
    <Card sx={{ width: '100%', ...(aviso ? { borderColor: 'warning.main' } : {}) }}>
      <CardActionArea component={Link} href={enlace} sx={{ height: '100%' }}>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Typography variant="body2" color="text.secondary">{titulo}</Typography>
          <Typography variant="h4" component="p" sx={{ mt: 'auto', pt: 1 }}>{valor}</Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

export default function PanelTaller() {
  const d = hoy();
  const puestos = useDatos<Lista<Puesto>>('/puestos');
  // Solo hacen falta los totales: se pide la página más pequeña.
  const citas = useDatos<Paginada<Cita>>(`/citas?fecha=${d}&activas=true&porPagina=10`);
  const pedidos = useDatos<Paginada<Pedido>>('/pedidos?estado=PENDIENTE&porPagina=10');
  const correcciones = useDatos<Paginada<Correccion>>('/correcciones?estado=PENDIENTE&porPagina=10');
  const reservas = useDatos<Paginada<ReservaMultiple>>('/reservas-multiples?estado=EN_ESPERA&porPagina=10');
  const disp = useDatos<{ dias: DiaDisponible[] }>(`/disponibilidad?desde=${d}&hasta=${d}`);
  const porRecibir = citas.datos?.total;
  const hoyDia = disp.datos?.dias[0];
  return (
    <>
      <Cabecera titulo="Panel del taller" subtitulo={diaLargo(d)} />
      <Grid container spacing={2} sx={{ mb: 4 }}>
        <Grid size={{ xs: 6, md: 3 }} sx={{ display: 'flex' }}><Kpi titulo="Vehículos por recibir hoy" valor={porRecibir ?? '…'} enlace="/jefe/citas" /></Grid>
        <Grid size={{ xs: 6, md: 3 }} sx={{ display: 'flex' }}><Kpi titulo="Ocupación de hoy" valor={hoyDia ? `${hoyDia.ocupadas} / ${hoyDia.capacidad}` : '…'} enlace="/jefe/personal" aviso={Boolean(hoyDia && hoyDia.ocupadas > hoyDia.capacidad)} /></Grid>
        <Grid size={{ xs: 6, md: 3 }} sx={{ display: 'flex' }}><Kpi titulo="Pedidos por aprobar" valor={pedidos.datos?.total ?? '…'} enlace="/jefe/pedidos" aviso={Boolean(pedidos.datos?.total)} /></Grid>
        <Grid size={{ xs: 6, md: 3 }} sx={{ display: 'flex' }}><Kpi titulo="Correcciones de fichaje" valor={correcciones.datos?.total ?? '…'} enlace="/jefe/jornadas" aviso={Boolean(correcciones.datos?.total)} /></Grid>
        {Boolean(reservas.datos?.total) && <Grid size={{ xs: 12, md: 3 }} sx={{ display: 'flex' }}><Kpi titulo="Empresas esperando hueco" valor={reservas.datos!.total} enlace="/jefe/empresas" aviso /></Grid>}
      </Grid>
      <Typography variant="h5" component="h2" sx={{ mb: 2 }}>Puestos</Typography>
      <Carga {...puestos}>
        {(p) => (
          <Grid container spacing={2}>
            {p.datos.filter((x) => x.activo).map((x) => (
              <Grid key={x.id} size={{ xs: 12, sm: 6, lg: 4 }} sx={{ display: 'flex' }}>
                <Card data-testid="puesto" sx={{ width: '100%' }}>
                  <CardActionArea component={Link} href={x.ocupadoPor ? `/mecanico/ordenes/${x.ocupadoPor.ordenId}` : '/jefe/citas'} sx={{ height: '100%' }}>
                    <CardContent>
                      <Typography variant="h6">{x.nombre}</Typography>
                      <Typography variant="body2" color={x.mecanicoHoy ? 'text.secondary' : 'warning.main'}>{x.mecanicoHoy ? x.mecanicoHoy.nombre : 'Sin mecánico hoy'}</Typography>
                      <Typography sx={{ mt: 1.5, mb: 1 }}>{x.ocupadoPor ? `${x.ocupadoPor.codigo} · ${x.ocupadoPor.matricula}` : 'Libre'}</Typography>
                      {x.ocupadoPor ? <ChipEstado {...ESTADO_ORDEN[x.ocupadoPor.estado]} /> : <ChipEstado tono="neutro" texto="Libre" />}
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Carga>
    </>
  );
}
