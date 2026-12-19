// Bounded, built-in lessons. No external model, execution, or external access.
const lessons = {
  python: {title:'Python: a number guessing exercise', lang:'python', file:'number_guess.py', code:`secret = 7
guess = int(input("Guess a number: "))
if guess == secret:
    print("Correct!")
else:
    print("Try again!")`, extra:`def play():
    secret = 7
    attempts = 0
    while True:
        try:
            guess = int(input("Guess 1-10: "))
        except ValueError:
            print("Enter a whole number.")
            continue
        if not 1 <= guess <= 10:
            print("Stay between 1 and 10.")
            continue
        attempts += 1
        if guess == secret:
            print(f"Won in {attempts} attempts!")
            break
        print("Too low" if guess < secret else "Too high")

if __name__ == "__main__":
    play()`, explain:'input returns text. Convert it to an integer, compare it with the target, and branch using if/else.', check:'Try 7, 3, and a nonnumeric input. The extended example validates input and keeps the loop running.'},
  html: {title:'HTML: a small personal landing page', lang:'html', file:'index.html', code:`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>My page</title>
</head>
<body>
  <h1>Welcome</h1>
  <p>My first website.</p>
</body>
</html>`, extra:`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My page</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      font-family: system-ui, sans-serif;
      background: #211a38;
      color: #fff;
    }
    main {
      width: min(90%, 480px);
      padding: 2rem;
      border-radius: 24px;
      background: #3b2d50;
    }
    a { color: #ffd4a5; }
    a:focus-visible { outline: 2px solid white; }
  </style>
</head>
<body>
  <main>
    <h1>Welcome</h1>
    <p>My first responsive website.</p>
    <a href="#about">About</a>
    <section id="about">
      <h2>About me</h2>
      <p>Add your interests here.</p>
    </section>
  </main>
</body>
</html>`, explain:'HTML defines content and structure. CSS controls appearance, layout, and responsive behavior.', check:'Open the file in a browser. Resize the window, tab to the link, and confirm the text remains readable.'},
  javascript: {title:'JavaScript: a counter',lang:'html',file:'counter.html',code:`<!doctype html>
<meta charset="utf-8">
<button id="add">Add 1</button>
<p id="count">0</p>
<script>
let count = 0;
document.querySelector("#add").onclick = () => {
  document.querySelector("#count").textContent = ++count;
};
</script>`,extra:`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Counter</title>
<style>
  body { font-family: system-ui; padding: 32px; }
  button { padding: 12px; margin-right: 8px; }
</style>
</head>
<body>
<h1>Counter</h1>
<p id="count" aria-live="polite">0</p>
<button id="add">Add 1</button>
<button id="remove">Subtract 1</button>
<button id="reset">Reset</button>
<script>
  let count = 0;
  const display = document.querySelector("#count");
  function render() {
    display.textContent = count;
  }
  document.querySelector("#add").onclick = () => {
    count += 1;
    render();
  };
  document.querySelector("#remove").onclick = () => {
    count -= 1;
    render();
  };
  document.querySelector("#reset").onclick = () => {
    count = 0;
    render();
  };
</script>
</body>
</html>`,explain:'An event handler updates application state and renders the new value using textContent.',check:'Click add twice, subtract once, then reset. The expected values are 2, 1, 0.'},
  debugging: {title:'Debugging Python: the entry point',lang:'python',file:'main.py',code:`def main():
    print("Hello!")

if __name__ == "__main__":
    main()`,extra:`def greet(name):
    return f"Hello, {name}!"

def main():
    name = input("Your name: ").strip()
    if not name:
        name = "world"
    print(greet(name))

def test_greet():
    assert greet("Ada") == "Hello, Ada!"
    assert greet("world") == "Hello, world!"

if __name__ == "__main__":
    test_greet()
    main()`,explain:'Python defines __name__ automatically. A bare name variable is not defined unless you assign it. The exact entry-point comparison is __name__ == "__main__".',check:'Run the example directly and then import it as a module. The entry-point guard runs main only when executed directly.'}
};
export function answer({prompt,advanced,longCode,imageCount}) {
 const topic=prompt.trim().toLowerCase();
 const key = ({'python lesson':'python','html lesson':'html','javascript lesson':'javascript','python debugging':'debugging'})[topic];
 if(!Object.hasOwn(lessons,key)) return {text:'This built-in study helper supports four lessons: HTML lesson, Python lesson, JavaScript lesson, and Python debugging. Choose one to receive a runnable example. It is not a general-purpose language model.'+(imageCount?' Your attachments were received; this helper cannot interpret image contents.':'')};
 const l=lessons[key];
 return {text:l.title+'\n\n'+l.explain+(advanced?'\n\nReasoning checklist\n1. Identify the inputs and expected output.\n2. Check the relevant language syntax.\n3. Test normal and edge cases before extending the example.\n\n'+l.check:'')+(imageCount?'\n\nAttachments received (not interpreted).':''),code:longCode?l.extra:l.code,lang:l.lang,file:l.file};
}
