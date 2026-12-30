// -----
// What a module says about itself (ADR 0036). The core only defines the shape:
// each module exports its own manifest, and `@repo/modules` lists them.
// `needs` names the modules that must be on for this one to work, and `labels`
// is each permission in words, as the role editor shows it.
// -----
export type ModuleManifest<Name extends string = string, Permission extends string = string> = {
  readonly name: Name;
  readonly needs: readonly string[];
  readonly permissions: readonly Permission[];
  readonly labels: Readonly<Record<Permission, string>>;
};

type Dependencies = Pick<ModuleManifest, "name" | "needs">;

export function moduleListProblems(modules: readonly Dependencies[]): string[] {
  const listed = new Map(modules.map((module) => [module.name, module]));
  const problems: string[] = [];
  const done = new Set<string>();
  const visit = (module: Dependencies, path: readonly string[]) => {
    if (path.includes(module.name)) {
      problems.push(`dependency cycle: ${[...path.slice(path.indexOf(module.name)), module.name].join(", ")}`);
      return;
    }
    if (done.has(module.name)) return;
    for (const name of module.needs) {
      const needed = listed.get(name);
      if (needed === undefined) problems.push(`${module.name} needs ${name}, which is not listed`);
      else visit(needed, [...path, module.name]);
    }
    done.add(module.name);
  };
  for (const module of modules) visit(module, []);
  return problems;
}
