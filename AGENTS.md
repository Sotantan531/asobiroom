# asobiroom — 開発ルール
## 担当
オーナーが方針・SNS・公開を担当。ChatGPT が企画・実装・検証・品質監査を直接担当する。Muse・Gemini・Codex は利用停止。再開はオーナーの明示承認のみ。OPS は owner/developer の2担当制とし、SNSは owner、開発と品質監査(review)は developer。旧連携・旧作業履歴は保存し、新規依頼や認証を有効にしない。外部AIへのデータ送信、SNS投稿、課金、新規秘密情報、デプロイは許可なしに行わない。
## 開始時
- docs/GAME_QUALITY.md、docs/GAME_CATALOG.md、docs/ROADMAP.md、ops/QUALITY-REVIEW-20261130.md を読む。home-catalog.js が現行公開対象の基準。未公開作品は別扱い。
- 最初は12作品を実際に起動し、確認済み・未確認を分離して監査する。評価の捏造禁止。ゲームごとに改善前後の証拠を残す。
- 1作品1ブランチ/PRを原則に、共通基盤は別PR。mainへの直接push、merge、本番公開は禁止（別途オーナー承認）。既存変更を上書きしない。共通ファイルに触れる場合は影響範囲を明示。
## 実装
既存ルール・ゲームID・URL・localStorageキー・API契約・ランキング・プロフィール・統計・速報・結果共有・テーマ・ホーム復帰・オンライン対戦を維持する。sector-01/sector-09の互換性も維持。D1の実データ操作・スキーマ変更・本番Worker変更は禁止。新ライブラリは既存技術で不足する根拠とライセンスを確認。重い演出は品質設定と低性能端末向け代替を設ける。無断の全面書き直し禁止。独自素材・商用利用可能な素材のみ。出典/ライセンス記録。クイズは一次資料・辞書・基準年を確認、疑義は出題停止。
## 検証
テストはlocalhost/隔離環境のみ。tests/README.md に従う。実際のAPIへ送信しない。ローカルの新規プロフィールのみ使用。既存テスト node crystal-pop/test-engine.cjs と node ops/test-community.mjs を実行。変更作品の開始→終了→再挑戦、操作、音、画面幅、エラー、FPS、失敗時挙動を確認。画面キャプチャはCI成果物またはローカルのみ。失敗を隠さない。未確認は未確認と報告。
## 完了報告
対象、ブランチ、変更、前後評価、テストコマンドと結果、スクリーンショット、リスク、ロールバック、未確認項目を記載。OPSの連携やDEVの公開は既存の承認経路で行い、実際に検証できたURLのみ提示する。公開テスト環境の本番API隔離とアクセス制限は別途確認。公開リポジトリに秘密情報や非公開ゲーム素材を追加しない。

# 3D asset and physics quality guidelines

## 3D asset quality
- Aim for convincing real-world proportions, silhouettes, construction details and material response when the game calls for realism. Stylization is appropriate when explicitly requested or established by the game.
- Do not use a pile of basic primitives as the final representation of a complex object when a purpose-built mesh would give a materially better result. Primitives are fine for simple shapes, collision proxies, prototypes, or where they genuinely match the object.
- Prefer purpose-built indexed meshes (e.g. Three.js BufferGeometry), profile/revolution meshes (LatheGeometry), bevelled extrusions, swept curves, lofts, or procedural surface modeling as appropriate. Blender/Python and GLB/glTF assets are encouraged when the tools are available and the asset benefits from them; do not introduce unnecessary dependencies.
- Use reference images, actual dimensions or reliable design references when available. Model meaningful features, including thickness, rounded edges, openings, seams, and functional contact surfaces; do not rely solely on textures to fake important geometry.
- Check topology, winding, normals, smoothing, UVs, scale, origin/pivot, orientation and triangulation. Avoid degenerate faces, unintended gaps, z-fighting, and unnecessary polygon density.
- Prefer reusable asset modules or GLB/glTF files for complex/repeated models. Keep editable generation source when practical. Use only original or appropriately licensed external assets; track attribution if required.

## Rendering and materials
- Use physically based materials where appropriate: base color, roughness, metalness, normal maps, transmission or transparency as needed. Match actual material properties rather than making every object glossy.
- Use coherent lighting, contact shadows, environment/reflection lighting and tone mapping. Preserve readability and gameplay. Do not substitute excessive bloom or postprocessing for accurate geometry.
- Optimize geometry, texture dimensions, draw calls, shadows, device pixel ratio, and memory for mobile as well as desktop. Use instancing, LOD or baked detail when useful; decide budgets based on the actual game and profiling.

## Physics and collision
- Separate visual meshes from physics colliders unless a shared representation is justified. Keep both aligned in scale, transform and contact geometry.
- Use simple analytic colliders where accurate, convex hulls or compound convex colliders for dynamic complex rigid bodies, and static triangle meshes when supported by the chosen engine. A concave moving body should not use an unsupported or unstable triangle mesh collider; retain functional holes and hooks through suitable compound geometry or convex decomposition.
- Use consistent units and plausible dimensions, mass, center of mass, inertia, gravity, friction, restitution and damping. Tune using actual gameplay and physical references, not arbitrary visual fixes.
- Consider fixed simulation steps, solver settings and continuous collision detection for fast objects where needed. Avoid tunneling, jitter, unstable resting contacts and unintended penetrations. Do not increase complexity without a measurable benefit.
- Keep visual animation synchronized with simulated motion; use physically plausible speeds, weight and timing.

## Definition of done
- A working placeholder is not a finished high-quality asset. Review silhouettes, materials, contact geometry and movement before marking complete.
- When tools allow, render and inspect representative close-ups and normal gameplay camera angles, including mobile layout. Test collisions, rest states, edge cases, performance and regressions in the relevant game.
- For substantial model or physics changes, report what changed, what tests actually ran, and any outstanding limitations. Never claim visual inspection, testing, deployment or verification that was not performed.
- If a tool needed for high-quality generation is unavailable, use the best suitable procedural technique available or explicitly label the limitation; do not silently downgrade the requested quality.
