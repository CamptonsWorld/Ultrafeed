// Which topic a kept video belongs to, from the words in its post. Pure, and it runs in the browser: nothing is sent.
// A clear word is worth two and a hint one. It takes two to decide; the person can move a video to any topic.
(function () {
  "use strict";
  const OTHER = "Everything else";
  const list = (s) => s.split(",").map((w) => w.trim()).filter(Boolean);
  const TOPICS = [
    ["AI", "ai, artificial intelligence, machine learning, deep learning, neural network, llm, large language model, chatgpt, gpt, openai, anthropic, claude code, deepmind, copilot, generative ai, ai agent, agentic, prompt engineering, mistral, llama, hugging face, stable diffusion, midjourney, agi, vibe coding, reinforcement learning, computer vision, nvidia, sora, veo",
      "claude, gemini, prompt, automation, inference, grok, robot, model, agent"],
    ["Software", "programming, programmer, coding, coder, software, web developer, web dev, app developer, javascript, typescript, rustlang, golang, kotlin, github, open source, linux, sql, database, api, frontend, backend, full stack, devops, docker, kubernetes, vscode, css, html, reactjs, nextjs, cybersecurity, computer science, hackathon, saas, indie hacker, source code, algorithm, self hosted, homelab, data science, build in public",
      "code, developer, python, app, website, server, startup, hacker, debug, cloud, plugin, terminal"],
    ["Science and space", "science, scientist, physics, chemistry, biology, astronomy, astrophysics, nasa, spacex, starship, james webb, telescope, black hole, quantum, neuroscience, genetics, dna, evolution, geology, dinosaur, mathematics, math, maths, theorem, researchers, microscope, molecule, galaxy, solar system, vaccine, crispr, relativity, biotech, space station, rocket launch, eclipse",
      "space, planet, study, research, brain, cell, energy, moon, mars, atom, star, universe, theory, discovery, bacteria, virus, rocket, lab, experiment"],
    ["Tech and gadgets", "technology, tech, gadget, smartphone, iphone, laptop, pc build, gaming pc, gpu, cpu, processor, semiconductor, raspberry pi, arduino, robotics, humanoid robot, humanoid, drone, smart home, smart glasses, vr headset, mechanical keyboard, electric vehicle, self driving, tesla, wearable",
      "android, google, apple, samsung, chip, robot, device, unboxing, setup, camera, innovation, battery"],
    ["Building and making", "engineering, engineer, 3d printing, 3d printed, 3d printer, cnc, cad, woodworking, welding, soldering, circuit board, pcb, prototype, maker, invention, how its made, blacksmith, workshop, diy, lathe, laser cutter, pottery, ceramics, glaze, kiln, sewing, knitting, crochet",
      "build, building, tool, repair, restoration, machine, factory, bridge, motor, craft, handmade, clay, vase, mug"],
    ["Weather and nature", "tornado, hurricane, cyclone, typhoon, thunderstorm, lightning, supercell, storm chaser, shelf cloud, dust devil, blizzard, flood, flooding, wildfire, earthquake, volcano, eruption, avalanche, tsunami, waterfall, northern lights, aurora, national park, meteorologist, okwx, txwx, wxtwitter",
      "storm, weather, cloud, rain, snow, wind, ocean, mountain, forest, river, wave, sunset, nature, garden"],
    ["Animals", "animals, wildlife, puppy, kitten, golden retriever, shark, whale, dolphin, elephant, gorilla, zoo, aquarium, veterinarian, dog, cat",
      "animal, pet, bird, horse, bear, lion, tiger, monkey, fish, snake, cow, rescue"],
    ["Design and art", "graphic design, ui design, ux design, web design, product design, figma, typography, illustration, digital art, motion design, blender 3d, animation, watercolor, architecture, interior design, photography, logo design, oil painting, sculpture, tattoo",
      "design, art, artist, drawing, painting, sketch, creative, blender, render, decor, cinematic"],
    ["News and politics", "breaking news, politics, trump, biden, congress, senate, senator, election, republican, democrat, supreme court, white house, immigration, israel, gaza, ukraine, russia, protest, geopolitics, prime minister, parliament",
      "news, government, president, vote, policy, law, police, breaking, military, war, border"],
    ["Business and money", "entrepreneur, small business, side hustle, passive income, investing, stock market, stocks, crypto, bitcoin, personal finance, real estate, ecommerce, venture capital, economy, inflation",
      "business, money, sales, marketing, job, career, income, market, startup, founder"],
    ["History and ideas", "history, historical, documentary, philosophy, psychology, economics, geography, book review, language learning, ancient rome, archaeology, did you know, stoicism, museum",
      "learn, book, fact, ancient, lesson, school, century, archive"],
    ["Sports and fitness", "nba, nfl, mlb, nhl, ufc, premier league, world cup, touchdown, slam dunk, basketball, football, soccer, baseball, hockey, tennis, wrestling, boxing, golf, workout, bodybuilding, crossfit, marathon, fitness, skateboarding, skateboard, surfing, snowboarding, climbing, olympics",
      "gym, coach, team, training, muscle, protein, goal, match, playoffs, stretch"],
    ["Games", "gaming, gamer, video game, gameplay, minecraft, fortnite, roblox, nintendo, playstation, xbox, valorant, gamedev, game dev, indie game, unreal engine, godot, speedrun, elden ring, gta, call of duty, league of legends",
      "game, steam, boss fight, level, streamer, twitch"],
    ["Music and dance", "choreography, song cover, new music, new song, rapper, concert, kpop, music video, lyrics, karaoke, dj set, orchestra, guitar solo",
      "dance, song, music, singer, singing, album, guitar, piano, drums, beat, band"],
    ["Food", "recipe, cooking, baking, restaurant review, chef, street food, meal prep, air fryer, dessert, sourdough, bbq",
      "food, eat, cook, dinner, lunch, breakfast, chicken, snack, coffee, kitchen, delicious, pasta, cake"],
    ["Cars", "supercar, car review, bmw, mustang, corvette, lamborghini, ferrari, porsche, jdm, formula 1, f1, nascar, motorcycle, diesel truck, dashcam",
      "car, truck, engine, driving, drift, race, exhaust, turbo"],
    ["Movies and TV", "movie, netflix, tv show, tv series, anime, marvel, dc comics, season finale, trailer, box office, star wars, filmmaking",
      "film, episode, series, actor, actress, scene, character, director"],
    ["Style and beauty", "makeup, skincare, outfit, hairstyle, nail art, lipstick, fashion week, fashion, perfume, streetwear, sneakers",
      "beauty, hair, nails, dress, style, wear"],
    ["Travel", "travel, road trip, vacation, bucket list, backpacking, solo travel, tourist, itinerary", "trip, beach, hotel, flight, city, island, japan, italy"],
    ["Funny", "meme, funny video, prank, skit, comedy, stand up comedy, lmao, lmfao, parody, satire, hilarious, shitpost",
      "funny, lol, joke, laugh, pov, bro, 😂, 🤣, 💀, 😭"],
  ].map(([name, strong, weak]) => ({ name, strong: list(strong), weak: list(weak) }));

  /** Lower case words with one space around each, so only whole words match. */
  function plain(s) {
    // In French and other languages "ai" is an ordinary word, so only the capitals or the hashtag count.
    const t = String(s || "").replace(/https?:\/\/\S+|@\w+/g, " ").replace(/(?<![\p{L}\p{N}#])ai(?![\p{L}\p{N}])/gu, " ").replace(/A\.I\./g, "AI").replace(/[’']/g, "");
    return " " + t.toLowerCase().replace(/(😂|🤣|💀|😭)/g, " $1 ").replace(/[^\p{L}\p{N}😂🤣💀😭]+/gu, " ").trim() + " ";
  }
  function best(text, tags = []) {
    const t = plain(text), set = new Set(tags.map((x) => x.toLowerCase()));
    const has = (w) => t.includes(` ${w} `) || t.includes(` ${w}s `) || set.has(w.replace(/ /g, ""));
    let top = "", most = 1;
    for (const x of TOPICS) {
      const n = Math.min(3, x.strong.filter(has).length) * 2 + Math.min(3, x.weak.filter(has).length);
      if (n > most) { most = n; top = x.name; }
    }
    return top;
  }
  const tidy = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 40);
  /** hunted: the topic it was found under. It decides when the post's own words don't. */
  function topicOf(r, hunted = "") {
    const words = tidy(hunted.replace(/\b(from|filter|lang|since|until|min_\w+):\S+/g, ""));
    const own = best(r.text, r.tags) || (words && !words.startsWith("@") && best(/^ai$/i.test(words) ? "AI" : words));
    if (own) return own;
    return words && !/^[@#]/.test(words) ? words[0].toUpperCase() + words.slice(1) : OTHER;
  }
  /** A list to paste: [[topic, [{ who, text, url }]]]. One line of words each, so it stays short. */
  function asText(groups) {
    const words = (s) => { const t = [...String(s || "").replace(/https?:\/\/\S+/g, " ").replace(/\s+/g, " ").trim()]; return t.length > 140 ? t.slice(0, 139).join("").trimEnd() + "…" : t.join(""); };
    return groups.map(([name, list]) => [name, ...list.map((v, i) => `${i + 1}. ${[v.who, words(v.text)].filter(Boolean).join(": ") || "Video"}\n   ${v.url}`)].join("\n")).join("\n\n");
  }
  const api = { asText, topicOf, tidy, OTHER, NAMES: [...TOPICS.map((t) => t.name), OTHER] };
  globalThis.UFShelves = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
