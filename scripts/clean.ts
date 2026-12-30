// 削除したソースの出力が配布物に残らないように、ビルドの前に dist を消す
import { rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
