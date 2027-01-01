plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// The signing key stays out of the repo. Point ULTRAFEED_KEY at the .jks file and ULTRAFEED_KEY_PASS at its password.
val key: String? = System.getenv("ULTRAFEED_KEY")

android {
    namespace = "world.campton.ultrafeed"
    compileSdk = 36
    defaultConfig {
        applicationId = "world.campton.ultrafeed"
        minSdk = 29
        targetSdk = 36
        // Raise both for every build that goes to the phone. Phones only take a higher code.
        versionCode = (findProperty("code") as String?)?.toInt() ?: 10
        versionName = (findProperty("label") as String?) ?: "0.5.1"
        // Where the app looks for its next version. The update test points it at the test machine.
        buildConfigField("String", "UPDATES", "\"${findProperty("updates") ?: "https://raw.githubusercontent.com/CamptonsWorld/Ultrafeed/android-updates/"}\"")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    signingConfigs {
        if (key != null) create("own") {
            storeFile = file(key)
            storePassword = System.getenv("ULTRAFEED_KEY_PASS")
            keyAlias = "ultrafeed"
            keyPassword = System.getenv("ULTRAFEED_KEY_PASS")
        }
    }
    buildTypes {
        release {
            // Not shrunk, so the app on the phone is the same code the emulator test runs.
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("own")
        }
    }
    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

// X's data is read by the browser extension's own parser, so there's one copy to keep right.
val xParser = tasks.register<Copy>("xParser") {
    from("../../src/lib/parse.js") { rename { "x-parse.js" } }
    into(layout.buildDirectory.dir("generated/x-parser"))
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("generated/x-parser"))
tasks.named("preBuild") { dependsOn(xParser) }

dependencies {
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-ktx:1.11.0")
    implementation("androidx.viewpager2:viewpager2:1.1.0")
    implementation("androidx.fragment:fragment:1.8.9") // ViewPager2 asks for one too old for the picture picker
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.media3:media3-exoplayer:1.8.0")
    implementation("androidx.media3:media3-datasource:1.8.0")
    implementation("androidx.media3:media3-database:1.8.0")
    implementation("io.coil-kt:coil:2.7.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.3.0")
}
