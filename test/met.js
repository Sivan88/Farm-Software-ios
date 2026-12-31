/* A forecast in the exact shape MET Norway sends outside the Nordic countries (checked 31 December 2026):
   hourly for 60 hours, then every 6 hours, on whole UTC hours, wind in m/s, no rain chance and no gusts. */
const H = 36e5;
module.exports = (start, { hours = 60, days = 9, at = () => ({}), made } = {}) => {
  const t0 = Date.parse(start), series = []; let t = t0;
  const step = (t, h) => {
    const o = { temp: 28, rh: 60, wind: 2.5, dir: 45, cloud: 40, rain: 0, sym: 'fair_day', dew: 19.4, ...at(t, h) };
    const d = { instant: { details: { air_pressure_at_sea_level: 1012, air_temperature: o.temp, cloud_area_fraction: o.cloud, dew_point_temperature: o.dew, relative_humidity: o.rh, wind_from_direction: o.dir, wind_speed: o.wind } }, next_12_hours: { summary: { symbol_code: 'cloudy' }, details: {} } };
    if (h === 1) d.next_1_hours = { summary: { symbol_code: o.sym }, details: { precipitation_amount: o.rain } };
    d.next_6_hours = { summary: { symbol_code: o.sym }, details: { air_temperature_max: o.hi ?? o.temp + 2, air_temperature_min: o.lo ?? o.temp - 4, precipitation_amount: h === 1 ? 99 : o.rain } };
    series.push({ time: new Date(t).toISOString().replace('.000', ''), data: d });
  };
  for (; t < t0 + hours * H || new Date(t).getUTCHours() % 6; t += H) step(t, 1);
  for (; t < t0 + days * 24 * H; t += 6 * H) step(t, 6);
  series.push({ time: new Date(t).toISOString().replace('.000', ''), data: { instant: { details: { air_temperature: 25, relative_humidity: 60, wind_speed: 2 } } } }); /* the last step has no period */
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [78.12, 10.12, 100] }, properties: { meta: { updated_at: made || new Date(t0 - H / 2).toISOString(), units: { wind_speed: 'm/s' } }, timeseries: series } };
};
