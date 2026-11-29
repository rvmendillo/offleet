import java.util.*;
// EXPECT: compile error
public class E23MissingParen {
    static void f() { if (true { } }
    public static void main(String[] args) { }
}
