# Mixamo → 游戏骨架 动作重定向工具

把 Mixamo 的 FBX 动画（45 骨 `mixamorig` 骨架）逐帧反解成本游戏程序化骨架的 17 个姿态参数，
再由游戏内的 `MIX_TRACKS` / `mixPlay` 回放。生成结果直接内嵌在 `sekiro-3d-duel.html` 的数据块里。

## 用法

```bash
cd tools/mixamo
npm init -y && npm i three@0.150.1
mkdir clips   # 把 Mixamo 下载的“无皮肤”FBX（或同名镜像文件）放这里，例如 Great_Sword_Slash.fbx
node convert.mjs   # 生成 tracks.json 与 mix_tracks.js
```

然后把 `mix_tracks.js` 的内容替换进 `sekiro-3d-duel.html` 中
`/* Mixamo 免费动作库（mocap）重定向后的姿态轨道数据 ... */` 这个 `<script>` 数据块即可。

## 说明

- 输出参数（×1000 取整）：`torsoX torsoZ headX shRx shRy shRz elRx blade shLx shLy shLz elLx thR knR thL knL hipY`。
  其中 `shRy / shLy` 是为重定向新增的肩部扭转轴（`applyPose` 已支持），`blade` 由手骨（手掌→中指根）方向估算。
- 每个片段会自动寻找「出刀帧」（右手速度峰值，排除首尾各 2 帧）作为三段映射的 `ta / tb`。
- **授权**：Mixamo 动作可用于游戏（含商业），但不得再分发原始 FBX；本目录不包含任何 FBX，也请不要把它们提交到仓库。
