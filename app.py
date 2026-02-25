from flask import Flask, render_template, request, jsonify
import tensorflow as tf
import numpy as np
from PIL import Image
import json

app = Flask(__name__)

# ---------------- LOAD SAVEDMODEL ----------------
print("Loading model...")
model = tf.saved_model.load("banana_model")
infer = model.signatures["serving_default"]
print("Model loaded successfully")

# ---------------- LOAD CLASSES ----------------
with open("classes.json", "r") as f:
    class_names = json.load(f)

# ---------------- REMEDY DATABASE ----------------
remedies = {
    "cordana": "Spray Mancozeb 2g per liter every 10 days.",
    "healthy": "Leaf is healthy. Maintain proper irrigation and nutrients.",
    "pestalotiopsis": "Remove infected leaves and apply copper fungicide.",
    "sigatoka": "Apply Propiconazole or Carbendazim spray weekly."
}

# ---------------- PREDICTION FUNCTION ----------------
def predict_image(img):
    img = img.resize((224, 224))
    img = np.array(img) / 255.0
    img = np.expand_dims(img, axis=0).astype(np.float32)

    # Call SavedModel inference
    output = infer(tf.constant(img))

    # Get prediction tensor
    pred = list(output.values())[0].numpy()

    index = np.argmax(pred)
    disease = class_names[index]
    confidence = float(np.max(pred)) * 100
    remedy = remedies.get(disease, "No remedy available")

    return disease, round(confidence, 2), remedy


# ---------------- ROUTES ----------------
@app.route("/")
def home():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    try:
        if "image" not in request.files:
            return jsonify({"error": "No file uploaded"})

        file = request.files["image"]

        if file.filename == "":
            return jsonify({"error": "No selected file"})

        img = Image.open(file.stream).convert("RGB")

        disease, confidence, remedy = predict_image(img)

        return jsonify({
            "disease": disease,
            "confidence": confidence,
            "remedy": remedy
        })

    except Exception as e:
        print("ERROR:", str(e))
        return jsonify({"error": str(e)})


# ---------------- RUN SERVER ----------------
if __name__ == "__main__":
    app.run(debug=True)