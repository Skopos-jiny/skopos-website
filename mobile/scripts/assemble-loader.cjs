// MainActivity 가 하는 것과 같은 방식으로 로더를 조립한다(시험과 문법 확인에 쓴다).
// 사용: node scripts/assemble-loader.cjs [사이트 주소] > out.js
const fs = require('fs'), path = require('path');
function quote(s) { // org.json.JSONObject.quote 와 같은 결과가 되도록
  return JSON.stringify(s).replace(/<\//g, '<\\/');
}
function assemble(opt = {}) {
  const dir = path.join(__dirname, '..', 'www', 'app');
  const loader = fs.readFileSync(path.join(dir, 'loader.js'), 'utf8');
  const bundled = opt.bundled != null ? opt.bundled : fs.readFileSync(path.join(dir, 'skopos-app.js'), 'utf8');
  return loader
    .split('"__BUNDLED__"').join(quote(bundled))
    .split('__ORIGIN__').join(opt.origin || 'https://skopos.kr')
    .split('__VERSION__').join(opt.version || '1.0.0')
    .split('__BUILD__').join(String(opt.build || 1));
}
module.exports = { assemble, quote };
if (require.main === module) process.stdout.write(assemble({ origin: process.argv[2] }));
