/*
 * 头像：你和角色各一个，存在 Companion 的 settings.avatars（{ user, character } = 图片 id）。
 * 没设就显示名字首字母。点头像 → 弹「换头像」小面板（从相册选 / 换回首字母）。
 * 朋友圈和日程页都用这一个组件，两边看到的是同一张。
 */
import { useRef, useState } from "react";
import { cx, imgUrl } from "./api.js";
import { Modal } from "./editors.jsx";

/** 头像只要小图：居中裁成正方形，缩到 400×400。 */
async function squareJpeg(file) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(400, side);
  const cv = document.createElement("canvas");
  cv.width = cv.height = out;
  cv.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  return cv.toDataURL("image/jpeg", 0.85);
}

export function Avatar({ owner, ctx, size = 40, editable = false, className = "" }) {
  const { data, names, open } = ctx;
  const isLoki = owner === "character";
  const name = isLoki ? names.loki : names.me;
  const id = data?.settings?.avatars?.[isLoki ? "character" : "user"];
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42), borderRadius: Math.round(size * 0.32) };
  const inner = id ? <img src={imgUrl(id)} alt={name} /> : <span>{Array.from(name || "?")[0]}</span>;
  if (!editable) {
    return (
      <div className={`av ${isLoki ? "lk" : "me"} ${className}`} style={style}>
        {inner}
      </div>
    );
  }
  return (
    <button type="button" className={`av ${isLoki ? "lk" : "me"} edit ${className}`} style={style} onClick={() => open({ kind: "avatar", owner })} aria-label={`更换 ${name} 的头像`}>
      {inner}
    </button>
  );
}

export function AvatarSheet({ owner, ctx, onClose }) {
  const { data, names, load, toast } = ctx;
  const isLoki = owner === "character";
  const who = isLoki ? "character" : "user";
  const name = isLoki ? names.loki : names.me;
  const has = !!data?.settings?.avatars?.[who];
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  async function pick(file) {
    if (!file) return;
    setBusy(true);
    try {
      const up = await cx("/image", { method: "POST", body: { data: await squareJpeg(file), source: "avatar", summary: `${name} 的头像` } });
      await cx("/avatar", { method: "PUT", body: { who, imageId: up.image.id } });
      await load();
      toast("头像换好了");
      onClose();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function reset() {
    setBusy(true);
    try {
      await cx("/avatar", { method: "PUT", body: { who, imageId: "" } });
      await load();
      onClose();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`${name} 的头像`} onClose={onClose}>
      <div className="avsheet">
        <Avatar owner={owner} ctx={ctx} size={88} />
      </div>
      <div className="opts">
        <button disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? "上传中…" : "从相册选一张"}
        </button>
        {has && (
          <button disabled={busy} onClick={reset}>
            换回首字母
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </Modal>
  );
}
