const picker = document.querySelector("#video");
const go = document.querySelector("#go");
picker.onchange = () => {
  const file = picker.files[0];
  go.disabled = !file;
  document.querySelector("#filename").textContent = file?.name || "動画を選ぶ";
  document.querySelector("#size").textContent = file ? (file.size/1048576).toFixed(1)+" MB" : "MP4 / MOV";
};
go.onclick = () => {
  const file = picker.files[0];
  if (!file) return;
  const format = document.querySelector("input[name=format]:checked").value;
  document.title = "音声の取り出し";
  const panel = document.querySelector("section");
  panel.innerHTML = '<div class="wave" aria-hidden="true"></div><h1 tabindex="-1">音声の取り出し</h1><p id="resultName"></p><p role="status"></p><a class="back" href="./index.html">動画を選び直す</a>';
  panel.querySelector("h1").focus();
  const name = file.name.replace(/\.[^.]+$/,"")+"."+format;
  panel.querySelector("#resultName").textContent = name;
  const status = panel.querySelector('[role="status"]');
  status.textContent = "変換エンジンを準備しています…";
  let worker;
  function fail(message) {
    worker?.terminate();
    status.textContent = message;

  }
  try { worker = new Worker(new URL("worker.js",location.href).href); }
  catch { fail("変換を開始できませんでした。ページを開き直してお試しください。"); return; }
  worker.onerror = () => fail("処理が中断されました。短い動画でもう一度お試しください。");
  worker.onmessage = ({data}) => {
    if(data.error) { fail(data.error); return; }
    if(data.status) { status.textContent = data.status; return; }
    worker.terminate();
    const audioFile = new File([data.bytes],name,{type:format === "m4a" ? "audio/mp4" : "audio/mpeg"});
    const url = URL.createObjectURL(audioFile);
    const audio = document.createElement("audio");
    audio.controls = true;
    audio.src = url;
    panel.insertBefore(audio,status);
    status.textContent = "";
    const payload = {files:[audioFile]};
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.textContent = "音声ファイルを保存";
    link.className = "action";
    const mobile = navigator.userAgentData?.mobile ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (mobile && navigator.share && navigator.canShare?.(payload)) {
      const share = document.createElement("button");
      share.textContent = "音声ファイルを共有";
      share.onclick = async () => {
        try { await navigator.share(payload); }
        catch(e) { if(e.name !== "AbortError") { status.textContent = "共有できませんでした。ファイルを保存して共有できます。"; share.replaceWith(link); } }
      };
      panel.insertBefore(share,status);
    } else {
      if (mobile) status.textContent = "この環境では音声ファイルを共有できないため、保存して使えます。";
      panel.insertBefore(link, status);
    }
  };
  worker.postMessage({file,format});
};
