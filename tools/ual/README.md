# Universal Animation Library → 游戏骨架 动作重定向工具

把 Quaternius《Universal Animation Library (Standard)》（CC0 1.0）的 GLB 动捕动画，
逐帧反解成本游戏程序化骨架的 17 个姿态参数（与 `tools/mixamo` 输出格式相同），
由游戏内的 `UAL_TRACKS` / `ualSample` 回放。

## 用法

```bash
cd tools/ual
npm init -y && npm i three@0.150.1
mkdir -p "Animation Library[Standard]/Godot"
# 把 UAL 压缩包解压后的 AnimationLibrary_Godot_Standard.glb 放到上面目录（或设置 UAL_GLB 指向它）
node convert.mjs        # 生成 ual_tracks.js
```

然后把 `ual_tracks.js` 的内容替换进 `sekiro-3d-duel.html` 中
`/* Universal Animation Library（Quaternius · CC0）重定向后的姿态轨道 ... */` 这个 `<script>` 数据块。

## 输出片段

| key | UAL clip | 时长 | 游戏用途 |
| --- | --- | --- | --- |
| swordIdle | Sword_Idle | 1.67s | 玩家待机（全身体）/ 行走时的上半身持刀架势 |
| walk | Walk_Loop | 1.33s | 慢速移动双腿（格挡移动 / 敌人绕行） |
| jog | Jog_Fwd_Loop | 0.93s | 奔跑双腿（玩家移动 / 敌人逼近） |
| hitChest | Hit_Chest | 0.33s | 玩家受击 |
| jumpLoop | Jump_Loop | 2.50s | 跳跃滞空 |
| death | Death01 | 2.40s | 玩家阵亡倒地 |
| atk1 / atk2 | Sword_Attack / Sword_Attack_RM | 1.53s | 备用（当前未启用，挥砍仍由 Mixamo 轨道驱动） |
| hitHead / jumpStart / jumpLand / roll | 同名片 | — | 备用（roll 需要整体翻转，当前骨架姿态参数不支持） |

## 说明

- 骨架为 Rigify 命名（`DEF-hips` / `DEF-spine003` / `DEF-upper_armR` …），面朝 +Z，与游戏骨架朝向一致，解算公式与 Mixamo 版相同。
- `headX` 已减去 Rigify 静置姿态的 0.12rad 头部基线。
- 全部动作版权为 CC0，可随意使用；转换脚本不依赖任何网络资源。
