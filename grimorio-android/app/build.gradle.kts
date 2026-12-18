plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.grimorio.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.grimorio.app"
        minSdk = 24
        targetSdk = 35
        versionCode = 2
        versionName = "3.0.0"

        vectorDrawables {
            useSupportLibrary = true
        }
    }

    flavorDimensions += "role"
    productFlavors {
        create("master") {
            dimension = "role"
            applicationIdSuffix = ".master"
            versionNameSuffix = "-master"
            resValue("string", "app_name", "Grimorio Master")
            buildConfigField("String", "APP_ROLE", "\"master\"")
        }
        create("player") {
            dimension = "role"
            applicationIdSuffix = ".player"
            versionNameSuffix = "-player"
            resValue("string", "app_name", "Grimorio Player")
            buildConfigField("String", "APP_ROLE", "\"player\"")
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
