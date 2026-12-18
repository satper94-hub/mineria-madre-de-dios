# Minería aluvial en Madre de Dios (2014–2025)

Mapeo anual de la minería aurífera aluvial con mosaicos medoid Landsat 8/9 y clasificación supervisada (Random Forest, SVM y XGBoost).

![Minería acumulada sobre imagen satelital](docs/img/mineria_acumulada_satelite.jpg)

*Año de primera detección con RF. Un píxel cuenta como minería cuando aparece dos años seguidos; así se acumulan 25 325 ha entre 2015 y 2025.*

| Modelo | Exactitud global | Kappa | F1 macro |
|---|---:|---:|---:|
| Random Forest | 89,6 % | 0,861 | 0,899 |
| SVM | **92,2 %** | **0,896** | **0,923** |
| XGBoost | 89,6 % | 0,860 | 0,897 |

*Test retenido del mosaico 2022 (20 % de los polígonos, ninguno compartido con entrenamiento).*

La superficie minera de cada año pasó de unas 9 000 ha en 2014 a más de 21 000 ha en 2025, con los tres modelos.

![Serie de minería por modelo](docs/img/serie_mineria_modelos.png)

![Mapas clasificados con RF 2014–2025](docs/img/mapas_rf_2014_2025.jpg)

![Expansión de la minería sobre imagen satelital](docs/img/expansion_mineria_satelite.jpg)

![Minería acumulada](docs/img/mineria_acumulada.jpg)

![Matrices de confusión en el test retenido](docs/img/matrices_confusion_test.png)

![Validación cruzada 4-fold por polígono](docs/img/validacion_cruzada_kfold.png)

## Flujo

1. `gee/mosaico_medoid.js`: mosaico medoid anual con Landsat 8 y 9 (ventana de ±6 meses), más temperatura superficial (LST) y número de observaciones válidas.
2. `gee/poligonos_entrenamiento.js`: polígonos de agua, minería, vegetación y suelo.
3. `notebooks/01_clasificacion_supervisada.ipynb`: 12 variables (6 bandas, LST, NDVI, MNDWI, BSI, NDTI y NDMI), partición 60/20/20 por polígono, Optuna, validación y clasificación del mosaico completo (RF y SVM en Earth Engine, XGBoost por bloques).
4. `notebooks/02_series_temporales_y_areas.ipynb`: hectáreas por clase y modelo, transiciones, tasas de expansión y minería acumulada.

En `resultados/` están las hectáreas de minería por año y modelo, y la tabla de validación del test retenido.

Jean Carlos Pérez Vega · Maestría en Inteligencia Artificial, UNMSM
