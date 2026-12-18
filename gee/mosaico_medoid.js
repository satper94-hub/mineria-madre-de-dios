// mosaico anual medoid Landsat 8/9 con LST y n_obs para Madre de Dios, se cambia solo ANIO
var AOI = ee.FeatureCollection('projects/trainingproject94/assets/AOI_MadreDeDios').geometry();

Map.centerObject(AOI, 10);
Map.setOptions('SATELLITE');

var ANIO           = 2022;
var BANDAS         = ['blue', 'green', 'red', 'nir', 'swir1', 'swir2'];
var DILATA_NUBE_PX = 2;
var N_OBS_MINIMO   = 3;

// ventana de +/-6 meses alrededor del año, igual para toda la serie
var MESES_EXTRA = 6;
var FECHA_INI = ee.Date(ANIO + '-01-01').advance(-MESES_EXTRA, 'month');
var FECHA_FIN = ee.Date(ANIO + '-12-31').advance( MESES_EXTRA, 'month');

var ASSET_SALIDA = 'projects/trainingproject94/assets/Mosaico_Medoid_' + ANIO + '_LST_OLI';

// preprocesamiento OLI (L8/L9): reflectancia, temperatura y máscaras
function preprocesar_OLI(img) {
  var opt = img.select('SR_B.').multiply(0.0000275).add(-0.2);
  var ter = img.select('ST_B10').multiply(0.00341802).add(149.0);

  // bits de QA_PIXEL: relleno, nube dilatada, cirros, nube y sombra
  var qa = img.select('QA_PIXEL');
  var qa_mask = qa.bitwiseAnd(1 << 0).eq(0)
        .and(qa.bitwiseAnd(1 << 1).eq(0))
        .and(qa.bitwiseAnd(1 << 2).eq(0))
        .and(qa.bitwiseAnd(1 << 3).eq(0))
        .and(qa.bitwiseAnd(1 << 4).eq(0));

  // se dilata la máscara porque los bordes de nube terminaban clasificados como agua
  if (DILATA_NUBE_PX > 0) {
    qa_mask = qa_mask.focal_min({radius: DILATA_NUBE_PX, units: 'pixels'});
  }

  var sat_mask = img.select('QA_RADSAT').eq(0);

  var aerosol_validos = [2, 4, 32, 64, 66, 68, 96, 100, 128, 130, 132, 160, 164];
  var aer_mask = img.select('SR_QA_AEROSOL')
                    .remap(aerosol_validos, ee.List.repeat(1, aerosol_validos.length), 0);

  return img.addBands(opt, null, true)
            .addBands(ter, null, true)
            .updateMask(qa_mask).updateMask(sat_mask).updateMask(aer_mask)
            .select(['SR_B2','SR_B3','SR_B4','SR_B5','SR_B6','SR_B7','ST_B10'],
                    ['blue','green','red','nir','swir1','swir2','lst']);
}

// medoid sobre las bandas espectrales
function medoid(coleccion) {
  var median = coleccion.select(BANDAS).median();
  var con_distancia = coleccion.map(function(img) {
    var dist = img.select(BANDAS).subtract(median).pow(2).reduce('sum');
    return dist.addBands(img);
  });
  var n_bandas = ee.Image(coleccion.first()).bandNames().length();
  return ee.ImageCollection(con_distancia)
            .reduce(ee.Reducer.min(n_bandas.add(1)))
            .select(ee.List.sequence(1, n_bandas),
                    ee.Image(coleccion.first()).bandNames());
}

// colección OLI del año (L9 solo aporta escenas desde fines de 2021)
var col_l8 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
                .filterBounds(AOI).filterDate(FECHA_INI, FECHA_FIN).map(preprocesar_OLI);
var col_l9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
                .filterBounds(AOI).filterDate(FECHA_INI, FECHA_FIN).map(preprocesar_OLI);

var col_oli             = col_l8.merge(col_l9);
var coleccion_espectral = col_oli.select(BANDAS);

print('Escenas ' + ANIO + ' (L8 / L9 / total):',
      col_l8.size(), col_l9.size(), col_oli.size());

// mosaico: espectral + LST + número de observaciones válidas
var mosaico_espectral = medoid(coleccion_espectral).clip(AOI);
var lst   = col_oli.select('lst').median().clip(AOI);
var n_obs = coleccion_espectral.select('red').count().unmask(0).rename('n_obs').clip(AOI);

var mosaico = mosaico_espectral.addBands(lst).addBands(n_obs);
print('Bandas del mosaico:', mosaico.bandNames());

// diagnóstico de cobertura antes de exportar
print('Percentiles de n_obs:', n_obs.reduceRegion({
  reducer: ee.Reducer.percentile([5, 25, 50, 75, 95]),
  geometry: AOI, scale: 300, maxPixels: 1e12
}));
print('Fracción del AOI con n_obs < ' + N_OBS_MINIMO + ':',
  n_obs.lt(N_OBS_MINIMO).reduceRegion({
    reducer: ee.Reducer.mean(), geometry: AOI, scale: 300, maxPixels: 1e12
  }));

Map.addLayer(mosaico, {bands: ['red','green','blue'], min: 0, max: 0.3},
             'Medoid ' + ANIO, true);
Map.addLayer(mosaico, {bands: ['swir1','nir','green'], min: 0, max: 0.4},
             'SWIR-NIR-Green ' + ANIO, false);
Map.addLayer(mosaico.select('lst'),
             {min: 295, max: 315,
              palette: ['#313695','#4575b4','#74add1','#ffffbf','#fdae61','#f46d43','#a50026']},
             'LST ' + ANIO, false);
Map.addLayer(n_obs, {min: 0, max: 12,
  palette: ['#000000','#a50026','#f46d43','#fdae61','#ffffbf','#74add1','#313695']},
  'n_obs ' + ANIO, false);

// exportar como enteros: espectrales x10000, lst x100, n_obs sin escalar
var bandas_esp = mosaico.select(BANDAS).multiply(10000).toInt16();
var banda_lst  = mosaico.select('lst').multiply(100).toInt16();
var banda_obs  = mosaico.select('n_obs').toInt16();
var mosaico_export = bandas_esp.addBands(banda_lst).addBands(banda_obs);

Export.image.toAsset({
  image: mosaico_export,
  description: 'Mosaico_Medoid_' + ANIO + '_LST_OLI',
  assetId: ASSET_SALIDA,
  region: AOI,
  scale: 30,
  maxPixels: 1e13,
  pyramidingPolicy: {'.default': 'mean'}
});
