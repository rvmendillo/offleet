import java.util.*;
// EXPECT: compile error
public class E21CharLossy {
    static void f() { char c = 'a'; c = c + 1; }
    public static void main(String[] args) { }
}
