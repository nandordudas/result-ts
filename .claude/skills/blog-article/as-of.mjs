// Lets a build believe that it is another day, so that it contains the articles scheduled until then:
// AS_OF=2027-03-01 NODE_OPTIONS="--import $PWD/.claude/skills/blog-article/as-of.mjs" pnpm docs:build
const Real = Date
const shift = Real.parse(process.env.AS_OF ?? '') - Real.now()
if (Number.isNaN(shift)) throw new Error('Set AS_OF to a day, such as 2027-03-01')

globalThis.Date = class extends Real {
  constructor(...args) {
    if (args.length > 0) super(...args)
    else super(Real.now() + shift)
  }

  static now() {
    return Real.now() + shift
  }
}
