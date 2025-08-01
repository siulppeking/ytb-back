const express = require("express");
const cors = require("cors");
const ytdl = require("@distube/ytdl-core");
const morgan = require("morgan");

const app = express();
app.use(cors());
app.use(morgan("dev"));

// Obtener info del video
app.get("/info", async (req, res) => {
  const videoURL = req.query.url;
  
  if (!videoURL || !ytdl.validateURL(videoURL)) {
    return res.status(400).json({ error: "URL de YouTube no válida" });
  }

  try {
    const info = await ytdl.getInfo(videoURL);

    // Filtrar formatos de video con audio (mp4)
    const formats = ytdl.filterFormats(info.formats, "audioandvideo");

    // Eliminar duplicados por calidad y ordenar de mayor a menor
    const videoOptions = Array.from(
      new Map(
        formats
          .filter(f => f.container === "mp4" && f.hasVideo)
          .map(f => [f.qualityLabel, { qualityLabel: f.qualityLabel, itag: f.itag }])
      ).values()
    ).sort((a, b) => parseInt(b.qualityLabel) - parseInt(a.qualityLabel));

    // Extraer mejor formato de audio
    const audioFormats = ytdl.filterFormats(info.formats, "audioonly");

    res.json({
      title: info.videoDetails.title,
      videoOptions,
      audioItag: audioFormats[0]?.itag || null,
    });
  } catch (err) {
    console.error("Error en /info:", err);
    res.status(500).json({ error: "No se pudo obtener la información del video" });
  }
});

// Descargar video/audio
app.get("/download", async (req, res) => {
  const { url, itag } = req.query;
  if (!url || !ytdl.validateURL(url) || !itag) {
    return res.status(400).json({ error: "Parámetros inválidos" });
  }

  try {
    const info = await ytdl.getInfo(url);
    const title = info.videoDetails.title.replace(/[^\w\s]/gi, "");
    const selectedFormat = info.formats.find(f => f.itag.toString() === itag);

    res.header("Content-Disposition", `attachment; filename="${title}.${selectedFormat.hasVideo ? "mp4" : "mp3"}"`);
    ytdl(url, { format: selectedFormat }).pipe(res);
  } catch (err) {
    res.status(500).json({ error: "Error al descargar el video" });
  }
});

app.listen(3000, () => console.log("Backend en http://localhost:3000"));
