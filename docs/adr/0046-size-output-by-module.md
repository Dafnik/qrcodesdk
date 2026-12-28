# Size output by module, not by final width

`moduleSize` is a whole number of pixels per module. A fixed final width is what developers often ask
for, but it would put module edges between pixels and blur raster output, which makes codes harder to
scan. The output therefore grows when a longer payload needs a larger symbol. SVG can be scaled with
CSS.
