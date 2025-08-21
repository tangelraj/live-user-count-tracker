from flask import Flask, jsonify, render_template, request
import sqlite3
import os
import threading

DB_PATH = "users.db"
LOCK = threading.Lock()

app = Flask(__name__)

def get_conn():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    exists = os.path.exists(DB_PATH)
    conn = get_conn()
    cur = conn.cursor()
    # create table if not exists
    cur.execute("""
        CREATE TABLE IF NOT EXISTS counters (
            key TEXT PRIMARY KEY,
            value INTEGER NOT NULL
        )
    """)
    if not exists:
        # seed the users count to 105 (matches example)
        cur.execute("INSERT OR REPLACE INTO counters (key, value) VALUES (?, ?)", ("users", 105))
    else:
        # ensure a 'users' row always exists
        cur.execute("INSERT OR IGNORE INTO counters (key, value) VALUES (?, ?)", ("users", 105))
    conn.commit()
    conn.close()

def get_count():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("SELECT value FROM counters WHERE key = ?", ("users",))
    row = cur.fetchone()
    conn.close()
    return int(row["value"]) if row else 0

def set_count(v):
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("UPDATE counters SET value = ? WHERE key = ?", (int(v), "users"))
    conn.commit()
    conn.close()

def increment_count(n=1):
    with LOCK:
        c = get_count()
        c += int(n)
        set_count(c)
        return c

# initialize DB and seed value
init_db()

@app.route("/")
def index():
    initial = get_count()
    # Jinja2 renders base structure and the initial count
    return render_template("index.html", title="Live User Count Tracker", initial_count=initial)

@app.route("/api/users/count", methods=["GET"])
def api_users_count():
    # returns { "count": 105 } style JSON
    return jsonify({"count": get_count()})

@app.route("/api/users/increment", methods=["POST"])
def api_users_increment():
    """
    Increment the count by 1 by default.
    Optional JSON body: { "n": 3 } to increment by 3.
    This route is provided so you can simulate arrivals during testing.
    """
    data = request.get_json(silent=True) or {}
    n = int(data.get("n", 1))
    new_count = increment_count(n)
    return jsonify({"count": new_count})

if __name__ == "__main__":
    # Development server
    app.run(debug=True)
