package world.campton.ultrafeed

/**
 * What a post is about. TikTok sends its own labels with every post ("Science", "Comedy"), and those count most.
 * Its hashtags, the writing on the video, the searches TikTok suggests beside it and the caption do the rest.
 * Everything here runs on the phone.
 */
enum class Topic(
    val label: String,
    /** On from the start. */
    val first: Boolean,
    /** When it's off, one clear sign keeps a post out, whatever else the post is about. */
    val firm: Boolean,
    labels: String, strong: String, weak: String,
    /** TikTok's own pages for this topic, which the app can look in. */
    val tags: List<String> = emptyList(),
) {
    AI("AI", true, false, "ai, artificial intelligence",
        "ai, artificial intelligence, machine learning, deep learning, neural network, neural net, llm, large language model, chatgpt, gpt, openai, anthropic, claude ai, claude code, gemini ai, deepmind, copilot, generative ai, genai, ai agent, agentic, prompt engineering, ai tool, ai news, mistral, llama, hugging face, stable diffusion, midjourney, rag pipeline, fine tuning, agi, ai model, ai research, aitok, vibe coding, cursor ai, reinforcement learning, computer vision, transformer model, perplexity ai, nvidia",
        "claude, gemini, prompt, automation, robot, inference, grok, sora", listOf("artificialintelligence", "aitools", "machinelearning")),
    SOFTWARE("Software", true, false, "coding, programming, software, software development, computers",
        "programming, programmer, coding, coder, software, software engineer, software developer, web developer, web dev, app developer, javascript, typescript, python code, learn python, rust lang, rustlang, golang, kotlin, github, open source, linux, sql, database, api, frontend, backend, full stack, devops, docker, kubernetes, vs code, vscode, css, html, react js, reactjs, nextjs, cybersecurity, computer science, hackathon, saas, indie hacker, source code, techtok coding, algorithm, terminal, self hosted, homelab, data science, codetok, buildinpublic, build in public",
        "code, developer, python, app, website, server, startup, hacker, debug, cloud, shipping, plugin, automation", listOf("coding", "softwareengineer", "programming")),
    SCIENCE("Science and space", true, false, "science, space, physics, chemistry, biology, astronomy, mathematics, math, nature science, medicine",
        "science, scientist, physics, chemistry, biology, astronomy, astrophysics, nasa, spacex, james webb, telescope, black hole, quantum, neuroscience, genetics, dna, evolution, geology, paleontology, mathematics, math, maths, calculus, theorem, experiment, researchers, microscope, molecule, particle, galaxy, solar system, spacetok, sciencetok, stem education, climate science, vaccine, crispr, relativity, thermodynamics, biotech, space station, rocket launch",
        "space, planet, study, research, brain, cell, cells, energy, moon, mars, atom, stars, star, universe, theory, discovery, bacteria, virus, ocean, rocket, lab", listOf("science", "sciencetok", "space")),
    TECH("Tech and gadgets", true, false, "technology, tech, tech products, electronic products, electronics, gadgets, smartphones, tech products & infos, digital products",
        "technology, tech, techtok, gadget, smartphone, android phone, iphone, pixel phone, laptop, pc build, gaming pc, gpu, cpu, processor, semiconductor, microchip, raspberry pi, arduino, robotics, humanoid robot, drone, smart home, smart glasses, vr headset, tech review, tech news, mechanical keyboard, battery tech, electric vehicle, 3d printer, wearable",
        "android, google, apple, samsung, chip, chips, robot, device, unboxing, setup, camera, innovation, startup, future", listOf("techtok", "technology", "robotics")),
    MAKING("Building and engineering", true, false, "engineering, diy & handcrafts, diy, crafts, woodworking, manufacturing, home improvement",
        "engineering, engineer, mechanical engineering, electrical engineering, 3d printing, 3d printed, 3dprint, cnc, cad, woodworking, welding, soldering, circuit board, pcb, prototype, maker, inventor, invention, machinist, how its made, how it works, blacksmith, workshop, diy project, lathe, laser cutter, fabrication",
        "diy, build, building, made this, tool, tools, repair, restoration, machine, factory, bridge, motor", listOf("engineering", "3dprinting", "maker")),
    DESIGN("Design and art", false, false, "art, drawing, painting, design, photography, architecture, interior design, graphics, digital art",
        "graphic design, ui design, ux design, uiux, ui ux, web design, product design, figma, typography, illustration, digital art, motion design, blender 3d, animation, art process, watercolor, architecture, interior design, photography, logo design, arttok",
        "design, art, artist, drawing, painting, sketch, creative, blender, render", listOf("uidesign", "graphicdesign", "blender3d")),
    GAMES("Games", false, false, "video games, games, gaming, mobile games, pc games, console games, non-video games, esports, board games",
        "gaming, gamer, video game, gameplay, minecraft, fortnite, roblox, nintendo, playstation, xbox, valorant, game dev, gamedev, indie game, unity3d, unreal engine, godot, speedrun, elden ring, gta, call of duty, league of legends",
        "game, games, steam, boss fight, level, streamer", listOf("gamedev", "indiegame", "gaming")),
    LEARN("History and ideas", false, false, "history, education, books, language, language learning, psychology, school education, culture",
        "history, historical, documentary, philosophy, psychology, economics, geography, booktok, book review, book recommendation, language learning, ancient rome, archaeology, did you know, explained, stoicism, learnontiktok, edutok",
        "learn, book, books, facts, ancient, lesson, school", listOf("history", "philosophy", "booktok")),
    BUSINESS("Business and money", false, false, "business, business & finance, finance, investing, real estate, career, personal finance, crypto, cryptocurrency, professional services",
        "entrepreneur, small business, side hustle, passive income, investing, stock market, stocks, crypto, bitcoin, personal finance, real estate, dropshipping, make money online, marketing strategy, ecommerce, venture capital",
        "business, money, sales, rich, marketing, job, career, income", listOf("entrepreneur", "personalfinance", "startup")),
    NEWS("News and politics", false, false, "news, politics, social news, news & politics, society, law, military",
        "breaking news, politics, president trump, trump, biden, congress, senate, election, republican, democrat, supreme court, white house, immigration, israel, gaza, ukraine, russia, protest, geopolitics, headline news",
        "news, government, president, vote, policy, law, police", listOf("news", "worldnews", "politics")),
    SPORTS("Sports and fitness", false, false, "sports, ball games, basketball, football, soccer, baseball, fitness, fitness & health, workout, gym, extreme sports, boxing, wrestling, golf, traditional sports, sport",
        "nba, nfl, mlb, nhl, ufc, premier league, world cup, touchdown, slam dunk, basketball, football, soccer, baseball, wrestling, boxing, golf, gymtok, workout, bodybuilding, weight loss, crossfit, marathon, fitness, leg day",
        "gym, coach, team, game day, training, muscle, protein", listOf("sports", "fitness", "gymtok")),
    MUSIC("Music and dance", false, false, "music, dance, singing, singing & dancing, singing & instruments, lip sync, lip-sync, concerts, dancing",
        "dance challenge, choreography, dance cover, song cover, new music, new song, guitar cover, piano cover, rapper, concert, kpop, k pop, music video, lyrics, lipsync, lip sync, karaoke, dj set",
        "dance, song, music, singer, singing, album, guitar, piano, beat", listOf("music", "dance", "musicproduction")),
    STYLE("Beauty and fashion", false, false, "beauty, beauty & style, makeup, hair, nails, outfit, fashion, skincare, beauty care, fashion & accessories, clothing, jewelry, sneakers",
        "makeup, skincare, grwm, get ready with me, ootd, outfit, haul, hairstyle, nail art, lipstick, foundation routine, fashion week, beauty hack, perfume, fit check, hair tutorial, eyelash",
        "beauty, fashion, hair, nails, dress, style, shein, sephora", listOf("fashion", "beauty", "skincare")),
    FOOD("Food", false, false, "food, cooking, food & drink, food display, mukbangs & tasting, baking, recipes, restaurants, drinks, desserts",
        "recipe, cooking, foodtok, mukbang, baking, restaurant review, taste test, chef, what i eat, street food, meal prep, air fryer, dessert, delicious",
        "food, eat, eating, cook, dinner, lunch, breakfast, chicken, snack, coffee, kitchen", listOf("foodtok", "recipe", "baking")),
    TRAVEL("Animals and travel", false, false, "animals, pets, pets & animals, cats, dogs, travel, nature, travel & places, wildlife, scenery, nature & animals, camping, tourism",
        "dogsoftiktok, catsoftiktok, my dog, my cat, puppy, kitten, golden retriever, pet owner, travel vlog, traveltok, wildlife, hiking, camping, road trip, vacation, bucket list, national park",
        "dog, cat, pet, travel, beach, hotel, animal, animals, nature, trip", listOf("travel", "wildlife", "dogsoftiktok")),
    CARS("Cars", false, false, "auto & vehicle, cars, auto, vehicles, motorcycles, racing, trucks, automotive",
        "cartok, supercar, car review, car detailing, bmw, mustang, corvette, lamborghini, ferrari, porsche, jdm, drift, burnout, formula 1, motorcycle, diesel truck, car mod, turbo",
        "car, cars, truck, engine, driving, exhaust", listOf("cartok", "f1", "carsoftiktok")),
    SCREEN("Movies, TV and celebrities", false, false, "movies, tv, tv shows, film, film & tv, celebrity, celebrities, anime, anime & comics, comics & cartoon, reality tv, movies & tv works, entertainment news, fan edits, cartoon",
        "movie clip, movie scene, netflix, tv show, tv series, anime, marvel, dc comics, celebrity, celebrities, kardashian, taylor swift, reality tv, love island, bravo tv, movie edit, edit audio, kdrama, season finale, trailer, red carpet",
        "movie, film, episode, series, actor, actress, fan, edit, character", listOf("movie", "anime", "filmtok")),
    LIFE("Daily life", false, false, "daily life, lifestyle, diary & vlog, vlog, family, relationships, romance, life hacks, random shoot, selfie, family & relationships, baby, home, home & garden, asmr, oddly satisfying, religion, spirituality, astrology",
        "day in my life, day in the life, daily vlog, storytime, story time, momtok, dating advice, relationship, boyfriend, girlfriend, my husband, my wife, couple goals, wedding, pregnancy, zodiac, tarot, manifest, manifestation, cleantok, asmr, oddly satisfying, morning routine",
        "vlog, mom, dad, baby, family, kids, love, routine, girls, bestie, cleaning, home", listOf("dayinmylife", "lifehacks", "cleantok")),
    MADE("Clips made by AI", false, true, "ai generated",
        "ai generated, aigenerated, ai video, aivideo, ai art, aiart, ai animation, aianimation, ai cat, aicat, ai cats, ai baby, ai story, ai fruit, ai movie, ai song, aislop, ai slop, brainrot ai, italian brainrot, made with ai, sora 2, sora2, veo 3, veo3, kling ai, klingai",
        ""),
    MEMES("Memes and jokes", false, true, "comedy, memes, humor, skits, skit, pranks, comedy & entertainment, stand-up comedy, comedy sketches, reaction, funny",
        "meme, memes, dank, shitpost, funny video, funny moments, try not to laugh, prank, skit, comedy, relatable, brainrot, skibidi, sigma, npc, ratio, pov when, pov you, me when, when your, when you realize, nobody absolutely nobody, lmao, lmfao, humor, humour, funnytok, stand up comedy, satire, parody, 6 7, six seven, capcut template, programmerhumor, techhumor, fail compilation, greenscreen meme, trollface, rizz, gyatt, delulu, i cant stop laughing, im crying laughing",
        "funny, lol, joke, jokes, hilarious, laugh, pov, bro, bruh, xyzbca, relate, 😂, 🤣, 💀, 😭"),
    NEGATIVE("Negative and drama", false, true, "crime, true crime, accident, horror, conspiracy, drama",
        "murder, murdered, murderer, suicide, rape, sexual assault, assault, domestic violence, abuser, abusive, racist, racism, car crash, plane crash, cheating husband, cheating wife, caught cheating, cheated on me, toxic ex, toxic relationship, gone wrong, disturbing, tragedy, tragic, rest in peace, rip, true crime, truecrime, serial killer, mass shooting, school shooting, street fight, fight breaks out, public freakout, karen, road rage, exposed, exposing, ragebait, rage bait, breakup, heartbroken, heartbreak, heartbreaking, depressed, depression, sadtok, traumatic, traumatized, bodycam, body cam, police chase, arrested, drama alert, tea spill, beef between, cancelled, hate comments, haters, humiliated, bullied, bullying, missing person, funeral, passed away, last words, scary story, horror story, end of the world, we are doomed, doomsday, nobody is talking about this, worst day of my life, society is cooked, were cooked, we are cooked",
        "died, dead, death, dies, kill, killed, killing, war, attack, attacked, angry, drama, victim, terrifying, crying, cried, sad, scary, worst, hate, disgusting, crisis, fight, fighting, scam, scammed, warning, ruined, destroyed, evil, prison, jail, crime, trauma, toxic, disaster, rant, nightmare, collapse, lawsuit, fired, layoffs, 💔, 😡, 🤬");

    val labels = list(labels).toSet()
    private val strong = list(strong)
    private val weak = list(weak)

    /** TikTok's label is worth most, then clear words, then hints. Hints alone need two. */
    internal fun score(seen: List<String>, text: String, tags: Set<String>): Pair<Int, Int> {
        // The first label is the closest one, and the last is often a drawer as wide as "Lifestyle".
        val label = seen.indexOfFirst { it in labels }.let { if (it < 0) 0 else if (it == 0) 3 else if (it == 1 && this != LIFE && this != LEARN) 2 else 1 }
        fun has(w: String) = " $w " in text || " ${w}s " in text || w.replace(" ", "") in tags
        return label + strong.count(::has).coerceAtMost(3) * 2 to weak.count(::has)
    }

    companion object {
        val FIRST get() = entries.filter { it.first }.map { it.name }

        /** Lower case words with single spaces around each, so whole words can be looked for. */
        private fun plain(s: String): String {
            // In French and Vietnamese "ai" is an ordinary word, so only the capital letters or the hashtag count.
            val t = Regex("(?<![\\p{L}\\p{N}#])ai(?![\\p{L}\\p{N}])").replace(s, " ").replace("A.I.", "AI").replace("’", "").replace("'", "")
            return " " + Regex("[^\\p{L}\\p{N}😂🤣💀😭💔😡🤬]+").replace(t.lowercase().replace(Regex("(😂|🤣|💀|😭|💔|😡|🤬)"), " $1 "), " ").trim() + " "
        }

        class Read(val scores: Map<Topic, Int>) {
            val top: Topic? = scores.filter { it.value >= 2 }.maxByOrNull { it.value }?.key
        }

        fun read(i: Item): Read {
            val all = i.text + " \n " + i.hint
            val tags = Regex("#([\\p{L}\\p{N}_]+)").findAll(all).map { it.groupValues[1].lowercase() }.toSet()
            val text = plain(all); val seen = i.labels.map { it.lowercase().trim() }
            val raw = entries.associateWith { it.score(seen, text, tags) }
            val subject = entries.filter { !it.firm }.maxOf { raw.getValue(it).first }
            return Read(raw.mapValues { (t, s) ->
                // "The death of a star" is science. Hints of gloom or fun don't outweigh a clear subject.
                s.first + if (t.firm && subject >= 2) minOf(s.second, 1) else minOf(s.second, 3)
            }.filterValues { it > 0 })
        }

        enum class Fit { IN, UNSURE, OUT }

        /** Whether a post belongs in the feed, given the topics that are on. */
        fun fit(r: Read, on: Set<String>): Fit {
            fun best(f: (Topic) -> Boolean) = r.scores.filterKeys(f).values.maxOrNull() ?: 0
            val yes = best { it.name in on }; val no = best { it.name !in on && !it.firm }; val firm = best { it.name !in on && it.firm }
            return when {
                firm >= (if (yes >= 3) maxOf(3, yes - 1) else 2) -> Fit.OUT
                yes >= 2 && yes >= no - 1 -> Fit.IN
                no >= 2 -> Fit.OUT
                else -> Fit.UNSURE
            }
        }
    }
}

private fun list(s: String) = s.split(",").map { it.trim() }.filter { it.isNotEmpty() }
