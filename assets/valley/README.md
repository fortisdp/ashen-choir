# Материалы Обители Веспер

Все 12 наборов взяты с Poly Haven и распространяются на условиях [CC0](https://polyhaven.com/en/license). Исходные ссылки и контрольные суммы MD5 сохранены в [sources.json](sources.json). Персонажи и их действия созданы для игры в Blender. Эти наборы относятся к окружению.

## Материалы

| Набор | Автор | Назначение |
| --- | --- | --- |
| [Mossy Cobblestone](https://polyhaven.com/a/mossy_cobblestone) | Sơn Nguyễn | Мост и внутренний двор |
| [Leaves Forest Ground](https://polyhaven.com/a/leaves_forest_ground) | Dario Barresi, Dimitrios Savva | Опавшая листва и земля у кромки дороги |
| [Old Stone Wall 02](https://polyhaven.com/a/old_stone_wall_02) | Charlotte Baglioni | Башни, стены и помост |
| [Cobblestone Floor 001](https://polyhaven.com/a/cobblestone_floor_001) | Rob Tuytel | Мощение крипты |
| [Mud Forest](https://polyhaven.com/a/mud_forest) | eye-candy.xyz | Почва в ущелье и наносы в крипте |

## Геометрия

| Набор | Автор |
| --- | --- |
| [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) | Kless Gyzen |
| [Dead Tree Trunk](https://polyhaven.com/a/dead_tree_trunk) | Rob Tuytel |
| [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) | Rob Tuytel, Rico Cilliers |
| [Fern 02](https://polyhaven.com/a/fern_02) | Rob Tuytel, Rico Cilliers |
| [Wooden Crate 01](https://polyhaven.com/a/wooden_crate_01) | James Ray Cock |
| [Wine Barrel 01](https://polyhaven.com/a/wine_barrel_01) | James Ray Cock |
| [Wooden Lantern 01](https://polyhaven.com/a/wooden_lantern_01) | James Ray Cock |

Модели собраны из glTF с локальными картами 1K. У фонаря стекло заменено светящимся материалом. Для травы и папоротников используются карты прозрачности. Модели расставляются группами и повторно используют материалы. Для стены используется рельеф по карте цвета. У дороги две пары карт цвета и нормалей, которые смешиваются в шейдере.

Сборка и игра используют готовые файлы из этой папки. Внешние запросы для запуска не нужны. Скрипт `studio/valley/pack.py` использовался при первичной упаковке загруженных материалов из локального кэша. Для переноса проекта он не требуется.

