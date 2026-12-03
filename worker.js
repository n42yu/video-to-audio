importScripts("ffmpeg-core.js");
self.onmessage = async ({data:{file,format}}) => {
  try {
    const response = await fetch("core.gz");
    if (!response.ok) throw new Error("変換エンジンを読み込めません。");
    const wasmBinary = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const core = await createFFmpegCore({wasmBinary});
    let noAudio = false;
    core.setLogger(({message}) => { if (/matches no streams/.test(message)) noAudio = true; });
    const input = "input";
    const out = "audio." + format;
    core.FS.mkdir("/media");
    core.FS.mount(core.FS.filesystems.WORKERFS, {blobs:[{name:input,data:file}]}, "/media");
    const source = ["-i","/media/"+input,"-map","0:a:0","-vn","-map_metadata","-1"];
    let codec = format === "mp3" ? ["-c:a","libmp3lame","-q:a","2"] : ["-c:a","aac","-b:a","192k"];
    if (format === "m4a") {
      core.ffprobe("-v","error","-select_streams","a:0","-show_entries","stream=codec_name","-of","csv=p=0","-o","codec","/media/"+input);
      if(core.ret === 0 && core.FS.readFile("codec",{encoding:"utf8"}).trim() === "aac") codec = ["-c:a","copy"];
      core.reset();
    }
    self.postMessage({status:"音声を取り出しています…"});
    if(core.exec(...source,...codec,out) !== 0) throw new Error(noAudio ? "この動画には音声トラックがありません。" : "変換できませんでした。動画の形式やサイズを確認してください。");
    const bytes = core.FS.readFile(out);
    self.postMessage({bytes},[bytes.buffer]);
  } catch(e) { self.postMessage({error:e.message || "変換に失敗しました。"}); }
};
