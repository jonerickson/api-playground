/**
 * Every API the playground knows. A language can appear several times, once for each framework:
 * keep those together, so that their beams land side by side. To add one, add it here and to
 * compose.yaml. A new language also needs the next --lang colour in globals.css, named after the
 * first part of the id. Its address is http://localhost:{port} unless API_{ID}_URL says otherwise,
 * with the id in capitals and its hyphens as underscores.
 */
export const languages = [
  { id: "go-gin", name: "Go", framework: "Gin", port: 3001 },
  { id: "go-laravel", name: "Go", framework: "Laravel", port: 3005 },
  { id: "javascript-express", name: "JavaScript", framework: "Express", port: 3002 },
  { id: "javascript-hono", name: "JavaScript", framework: "Hono", port: 3012 },
  { id: "python-flask", name: "Python", framework: "Flask", port: 3003 },
  { id: "python-fastapi", name: "Python", framework: "FastAPI", port: 3010 },
  { id: "php-laravel", name: "PHP", framework: "Laravel", port: 3004 },
  { id: "php-symfony", name: "PHP", framework: "Symfony", port: 3013 },
  { id: "rust-laravel", name: "Rust", framework: "Laravel", port: 3006 },
  { id: "java-spring", name: "Java", framework: "Spring Boot", port: 3007 },
  { id: "csharp-aspnet", name: "C#", framework: "ASP.NET Core", port: 3008 },
  { id: "ruby-rails", name: "Ruby", framework: "Rails", port: 3009 },
  { id: "elixir-phoenix", name: "Elixir", framework: "Phoenix", port: 3011 },
] as const;

export type Language = (typeof languages)[number];
export type LanguageId = Language["id"];

/** Colour stands for the language, so frameworks in one language share it and are told apart by name. */
export function colour(id: LanguageId) {
  return `var(--lang-${id.split("-")[0]})`;
}

/** The shortest name that means only this API: "Go", or "Go Gin" once Go has a second framework. */
export function label({ name, framework }: Language) {
  return languages.filter((language) => language.name === name).length > 1 ? `${name} ${framework}` : name;
}
