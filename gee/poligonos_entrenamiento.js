// polígonos de entrenamiento por clase, digitalizados en el editor de GEE
// agua, mineria, vegetacion y suelo son las capas dibujadas a mano
var ANIO = 2022;

var c_agua       = ee.FeatureCollection(agua).map(      function(f){ return f.set('clase', 0); });
var c_mineria    = ee.FeatureCollection(mineria).map(   function(f){ return f.set('clase', 1); });
var c_vegetacion = ee.FeatureCollection(vegetacion).map(function(f){ return f.set('clase', 2); });
var c_suelo      = ee.FeatureCollection(suelo).map(     function(f){ return f.set('clase', 3); });

var poligonos = c_agua.merge(c_mineria).merge(c_vegetacion).merge(c_suelo);

// revisar antes de exportar
print('Polígonos por clase:', poligonos.aggregate_histogram('clase'));
print('Total polígonos:', poligonos.size());
Map.addLayer(poligonos, {color: 'red'}, 'Polígonos entrenamiento ' + ANIO);

Export.table.toAsset({
  collection: poligonos,
  description: 'Poligonos_clasificacion_' + ANIO,
  assetId: 'projects/trainingproject94/assets/Poligonos_clasificacion_' + ANIO
});
