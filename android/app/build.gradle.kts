// Corelink Android app (NEXT-34b): opens the live site full screen (Trusted
// Web Activity) and adds a home screen widget with today's tasks.
// Built by .github/workflows/android.yml. Not shipped with the website.
plugins { id("com.android.application") }

val keystorePath = System.getenv("CORELINK_KEYSTORE")
val keystorePassword = System.getenv("CORELINK_KEYSTORE_PASSWORD")

android {
    namespace = "app.corelink.widget"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.corelink.widget"
        minSdk = 24
        targetSdk = 35
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1.0"
        // Public values only (same as js/config.js).
        buildConfigField("String", "SITE_URL", "\"https://corelink-sigma.vercel.app\"")
        buildConfigField("String", "SUPABASE_URL", "\"https://uxtljbnljoelsvhusivo.supabase.co\"")
        buildConfigField("String", "SUPABASE_KEY", "\"sb_publishable_XXM43sSic0f-tE75aVJ8GA_vxULHGiV\"")
    }

    buildFeatures { buildConfig = true }

    signingConfigs {
        if (keystorePath != null && keystorePassword != null) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = keystorePassword
                keyAlias = "corelink"
                keyPassword = keystorePassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
