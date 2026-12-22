# 修仙問道

仿《王權》（Reigns）的修仙滑卡遊戲雛形，目前是 v1.0.0。

左右滑動事件卡做抉擇，平衡修為、壽命、靈石、道心四個屬性，從煉氣一路突破到渡劫飛昇。途中可以留在宗門往上爬、離宗當散修、叛逃、入魔，或走上合歡宗的路。

## 怎麼玩

- 用瀏覽器直接開 `index.html` 就能玩，手機、電腦都可以。也可以開 GitHub Pages，把它放上網。
- 手機：左右拖曳卡片。
- 電腦：按方向鍵預覽，同方向再按一次確定，Esc 取消。
- 進度和成就存在瀏覽器裡（localStorage）。
- 選單裡的「分享連結」會分享目前這個網頁的網址：手機上會叫出系統的分享，電腦上會把連結複製起來。

## 檔案

- `index.html`：畫面與操作
- `engine.js`：規則、數值設定（CFG）、物品（ITEMS）、成就
- `data.js`：事件卡，共 210 張
- `art.js`：卡面插圖，由插圖原始檔打包產生
- `tools/`：開發用，玩遊戲不需要
  - `test_v09.js`：規則測試，148 項
  - `test_role.js`、`test_dark.js`：身分與魔道路線的測試
  - `sim.js`：模擬上千局，檢查各境界的突破、飛昇率、物品取得率

## 開發

需要 Node.js：

```
node tools/test_v09.js
START=new node tools/sim.js 1500 normal
```

`sim.js` 的起點可以用 `START=new|ortho|demon|hehuan|duo` 切換，玩家習慣可以用 `random`、`casual`、`normal`、`greedy`。
