// bun-types などが持つ ambient 宣言を模したもの。mapper が優先されることを確認する
declare module "*.html" {
  const bundle: unknown;
  export default bundle;
}
